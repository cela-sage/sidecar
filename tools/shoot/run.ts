import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import z from "zod";
import { Areas, isArea, storageOf, type Area } from "./area.ts";
import { launchShooter, type Shooter } from "./page.ts";
import { SeedName, type ShotState } from "./state.ts";
import { describeStep } from "./step.ts";

const USAGE =
  "usage: node tools/shoot/run.ts <loopback url> --out <folder outside the checkout> [--area frame,board,chat] [--only <id>,...] [--width 1000,1512] [--height 949] [--theme light,dark] [--seed first|two]";
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);
const CHECKOUT = resolve(import.meta.dirname, "../..");

const list = <T extends z.ZodType>(item: T) =>
  z.preprocess((text) => (typeof text === "string" ? text.split(",").filter(Boolean) : text), z.array(item).min(1));

const Args = z.object({
  url: z.url().refine((url) => LOOPBACK.has(new URL(url).hostname), "only a page served on this Mac"),
  out: z
    .string()
    .refine(isAbsolute, "an absolute folder")
    .refine(
      (folder) => relative(CHECKOUT, folder).startsWith(".."),
      "a folder outside the checkout, so no shot reaches git",
    ),
  area: list(z.custom<Area>((name) => typeof name === "string" && isArea(name), "frame, board or chat")).default([
    "frame",
    "board",
    "chat",
  ]),
  only: list(z.string()).optional(),
  width: list(z.coerce.number().int().positive()).default([1000, 1512]),
  height: z.coerce.number().int().positive().default(949),
  theme: list(z.enum(["light", "dark"])).default(["light", "dark"]),
  seed: SeedName.default("first"),
});

const Entry = z.object({
  area: z.string(),
  id: z.string(),
  screen: z.string(),
  state: z.string(),
  path: z.string(),
  steps: z.array(z.string()),
  width: z.number(),
  theme: z.enum(["light", "dark"]),
  file: z.string(),
  missed: z.string().optional(),
  refused: z.array(z.string()).optional(),
  absent: z.boolean().optional(),
  note: z.string().optional(),
});
type Entry = z.infer<typeof Entry>;
const Manifest = z.object({ url: z.string(), height: z.number(), entries: z.array(Entry) });
type Manifest = z.infer<typeof Manifest>;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string" },
    area: { type: "string" },
    only: { type: "string" },
    width: { type: "string" },
    height: { type: "string" },
    theme: { type: "string" },
    seed: { type: "string" },
  },
});
const args = Args.safeParse({ url: positionals[0], ...values });
if (!args.success) {
  console.error(`${z.prettifyError(args.error)}\n${USAGE}`);
  process.exit(2);
}
const { url, out, area: areas, only, width: widths, height, theme: themes, seed } = args.data;

for (const [name, states] of Object.entries(Areas)) {
  const ids = states.map((one) => one.id);
  const twice = ids.find((id, index) => ids.indexOf(id) !== index);
  if (twice) throw new Error(`${name} has two states named ${twice}`);
}

// A run shoots the states of the seed its server holds, so a pass on the first seed never misses the second's.
const picked = areas.flatMap((area) =>
  Areas[area]
    .filter((one) => (one.seed ?? "first") === seed && (!only || only.includes(one.id)))
    .map((state) => ({ area, state })),
);
if (!picked.length) {
  console.error(`no state of ${areas.join(", ")} on the ${seed} seed is named ${only?.join(", ")}`);
  process.exit(2);
}

const manifestPath = join(out, "index.json");
const kept: Manifest = existsSync(manifestPath)
  ? Manifest.parse(JSON.parse(readFileSync(manifestPath, "utf8")))
  : { url, height, entries: [] };

const shoot = async (shooter: Shooter, { area, state }: { area: Area; state: ShotState }): Promise<Entry[]> => {
  mkdirSync(join(out, area), { recursive: true });
  const taken: Entry[] = [];
  for (const theme of themes) {
    for (const width of widths) {
      const file = `${area}/${state.id}--${width}-${theme}.png`;
      const entry = {
        area,
        id: state.id,
        screen: state.screen,
        state: state.state,
        path: state.path,
        steps: (state.steps ?? []).map(describeStep),
        width,
        theme,
        file,
      };
      if (state.widths && !state.widths.includes(width)) {
        taken.push({ ...entry, absent: true });
        continue;
      }
      const started = Date.now();
      const taking = await shooter
        .shoot({
          url: new URL(state.path, url).href,
          theme,
          width,
          height,
          steps: state.steps,
          storage: storageOf(state),
          fullScreen: state.fullScreen,
        })
        .catch((error: unknown) => (error instanceof Error ? error : new Error(String(error))));
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      if (taking instanceof Error) {
        console.error(`${file} missed after ${seconds} s: ${taking.message}`);
        taken.push({ ...entry, missed: taking.message });
        continue;
      }
      const { png, refused } = taking;
      writeFileSync(join(out, file), png);
      const wrote = refused.length ? `, refused ${refused.join(", ")}` : "";
      console.log(`${file} in ${seconds} s${wrote}`);
      taken.push(refused.length ? { ...entry, refused } : entry);
    }
  }
  return taken;
};

const stands = (entry: Entry): boolean => isArea(entry.area) && Areas[entry.area].some((one) => one.id === entry.id);
// A state taken out of the run keeps its row while its shots are on disk, since a finding may still compare against them.
const keeps = (entry: Entry): boolean =>
  stands(entry) || (!entry.missed && !entry.absent && existsSync(join(out, entry.file)));

const indexOf = ({ url, height, entries }: Manifest): string => {
  const sizes = [...new Set(entries.map((entry) => entry.width))].sort((a, b) => a - b);
  const columns = sizes.flatMap((width) => (["light", "dark"] as const).map((theme) => ({ width, theme })));
  const cell = (found: Entry | undefined): string => {
    if (!found) return "";
    if (found.absent) return "not at this width";
    if (found.missed) return `missed: ${found.missed.replaceAll("|", "\\|")}`;
    const said = [found.refused && `refused ${found.refused.join(", ")}`, found.note].filter(Boolean);
    return [`[shot](${found.file})`, ...said].join(", ");
  };
  const lines = [
    "# Capture run",
    "",
    `Shot from ${url}, ${entries.filter((entry) => !entry.missed && !entry.absent).length} shots in a window ${height} pt high at twice its size, with reduced motion so every transition has ended. Each row is one state, opened fresh with its steps, and a shot only reads, so a request that would write is refused and named in its cell.`,
    "",
  ];
  for (const area of Object.keys(Areas)) {
    const ofArea = entries.filter((entry) => entry.area === area);
    if (!ofArea.length) continue;
    lines.push(`## ${area}`, "");
    for (const screen of [...new Set(ofArea.map((entry) => entry.screen))]) {
      lines.push(`### ${screen}`, "");
      lines.push(`| State | Steps | ${columns.map(({ width, theme }) => `${width} ${theme}`).join(" | ")} |`);
      lines.push(`| --- | --- | ${columns.map(() => "---").join(" | ")} |`);
      const ofScreen = ofArea.filter((entry) => entry.screen === screen);
      for (const id of [...new Set(ofScreen.map((entry) => entry.id))]) {
        const rows = ofScreen.filter((entry) => entry.id === id);
        const [first] = rows;
        if (!first) continue;
        const cells = columns.map(({ width, theme }) =>
          cell(rows.find((entry) => entry.width === width && entry.theme === theme)),
        );
        const gone = stands(first) ? "" : ", no longer in the run";
        lines.push(
          `| ${first.state} \`${id}\`${gone} | ${first.steps.join(", ") || first.path} | ${cells.join(" | ")} |`,
        );
      }
      lines.push("");
    }
  }
  return lines.join("\n");
};

const shooter = await launchShooter({ width: Math.max(...widths), height });
const fresh: Entry[] = [];
try {
  for (const one of picked) fresh.push(...(await shoot(shooter, one)));
} finally {
  shooter.stop();
}

const byFile = new Map(kept.entries.filter(keeps).map((entry) => [entry.file, entry]));
for (const entry of fresh) byFile.set(entry.file, entry);
const manifest: Manifest = { url, height, entries: [...byFile.values()] };
writeFileSync(manifestPath, `${JSON.stringify(manifest, undefined, 2)}\n`);
writeFileSync(join(out, "index.md"), indexOf(manifest));
const missed = fresh.filter((entry) => entry.missed).length;
const saved = fresh.filter((entry) => !entry.missed && !entry.absent).length;
console.log(`${saved} shots saved and ${missed} missed on the ${seed} seed, listed in ${join(out, "index.md")}`);
