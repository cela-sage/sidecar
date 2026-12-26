import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { parseArgs } from "node:util";
import { uniq } from "es-toolkit";
import z from "zod";
import { ShootArgs } from "./args.ts";
import { Manifest, type Entry } from "./manifest.ts";
import { launchShooter, type Shooter } from "./page.ts";
import { readme } from "./readme/shots.ts";
import type { ShotState } from "./state.ts";
import { describeStep } from "./step.ts";

const USAGE =
  "usage: node tools/shoot/run.ts <loopback url> --out <folder outside the checkout> [--only <id>,...] [--width 1280] [--height 800] [--theme light,dark]";
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

const ids = readme.map((one) => one.id);

const Args = z.object({
  url: z.url().refine((url) => LOOPBACK.has(new URL(url).hostname), "only a page served on this Mac"),
  out: z
    .string()
    .refine(isAbsolute, "an absolute folder")
    .refine(ShootArgs.isOutside, "a folder outside the checkout, so no shot reaches git"),
  only: ShootArgs.list(z.enum(ids)).default(ids),
  width: ShootArgs.list(z.coerce.number().int().positive()).default([1280]),
  height: z.coerce.number().int().positive().default(800),
  theme: ShootArgs.list(z.enum(["light", "dark"])).default(["light", "dark"]),
});

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string" },
    only: { type: "string" },
    width: { type: "string" },
    height: { type: "string" },
    theme: { type: "string" },
  },
});
const args = Args.safeParse({ url: positionals[0], ...values });
if (!args.success) {
  console.error(`${z.prettifyError(args.error)}\n${USAGE}`);
  process.exit(2);
}
const { url, out, only, width: widths, height, theme: themes } = args.data;

const manifestPath = join(out, "index.json");
const kept: Manifest = existsSync(manifestPath)
  ? Manifest.parse(JSON.parse(readFileSync(manifestPath, "utf8")))
  : { url, height, entries: [] };

mkdirSync(out, { recursive: true });
const viewport = { width: Math.max(...widths), height };
let shooter: Shooter = await launchShooter(viewport);

// A miss can leave Chrome stuck, which would miss every shot after it, so the shot after a miss starts on a fresh Chrome.
const shoot = async ({ id, state, path, steps = [], storage }: ShotState): Promise<Entry[]> => {
  const taken: Entry[] = [];
  for (const theme of themes) {
    for (const width of widths) {
      const file = `${id}--${width}-${theme}.png`;
      const entry = { id, state, path, steps: steps.map(describeStep), width, theme, file };
      const started = Date.now();
      const taking = await shooter
        .shoot({ url: new URL(path, url).href, theme, width, height, steps, storage })
        .catch((error: unknown) => (error instanceof Error ? error : new Error(String(error))));
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      if (taking instanceof Error) {
        console.error(`${file} missed after ${seconds} s: ${taking.message}`);
        taken.push({ ...entry, missed: taking.message });
        shooter.stop();
        shooter = await launchShooter(viewport);
        continue;
      }
      const { png, refused, masks } = taking;
      writeFileSync(join(out, file), png);
      const wrote = refused.length ? `, refused ${refused.join(", ")}` : "";
      console.log(`${file} in ${seconds} s${wrote}`);
      taken.push({ ...entry, masks, ...(refused.length ? { refused } : {}) });
    }
  }
  return taken;
};

const stands = (entry: Entry): boolean => ids.includes(entry.id);
// A state taken out of the run keeps its row while its shots are on disk, since a finding may still compare against them.
const keeps = (entry: Entry): boolean => stands(entry) || (!entry.missed && existsSync(join(out, entry.file)));

const indexOf = ({ url, height, entries }: Manifest): string => {
  const sizes = uniq(entries.map((entry) => entry.width)).toSorted((a, b) => a - b);
  const columns = sizes.flatMap((width) => (["light", "dark"] as const).map((theme) => ({ width, theme })));
  const cell = (found: Entry | undefined): string => {
    if (!found) return "";
    if (found.missed) return `missed: ${found.missed.replaceAll("|", "\\|")}`;
    const shot = `[shot](${found.file})`;
    return found.refused ? `${shot}, refused ${found.refused.join(", ")}` : shot;
  };
  const lines = [
    "# Capture run",
    "",
    `Shot from ${url}, ${entries.filter((entry) => !entry.missed).length} shots in a window ${height} pt high at twice its size, with reduced motion so every transition has ended. Each row is one state, opened fresh with its steps, and a shot only reads, so a request that would write is refused and named in its cell.`,
    "",
    `| State | Steps | ${columns.map(({ width, theme }) => `${width} ${theme}`).join(" | ")} |`,
    `| --- | --- | ${columns.map(() => "---").join(" | ")} |`,
  ];
  for (const [id, rows] of Map.groupBy(entries, (entry) => entry.id)) {
    const [first] = rows;
    if (!first) continue;
    const cells = columns.map(({ width, theme }) =>
      cell(rows.find((entry) => entry.width === width && entry.theme === theme)),
    );
    const gone = stands(first) ? "" : ", no longer in the run";
    lines.push(`| ${first.state} \`${id}\`${gone} | ${first.steps.join(", ") || first.path} | ${cells.join(" | ")} |`);
  }
  return `${lines.join("\n")}\n`;
};

const write = (fresh: Entry[]): void => {
  const byFile = new Map(kept.entries.filter(keeps).map((entry) => [entry.file, entry]));
  for (const entry of fresh) byFile.set(entry.file, entry);
  const manifest: Manifest = { url, height, entries: [...byFile.values()] };
  writeFileSync(manifestPath, `${JSON.stringify(manifest, undefined, 2)}\n`);
  writeFileSync(join(out, "index.md"), indexOf(manifest));
};

// The index is written after each state, so a run stopped midway keeps the rows and masks of what it took.
const fresh: Entry[] = [];
try {
  for (const one of readme.filter(({ id }) => only.includes(id))) {
    fresh.push(...(await shoot(one)));
    write(fresh);
  }
} finally {
  shooter.stop();
}
const missed = fresh.filter((entry) => entry.missed).length;
const saved = fresh.length - missed;
console.log(`${saved} shots saved and ${missed} missed, listed in ${join(out, "index.md")}`);
