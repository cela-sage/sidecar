import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import { findState, storageOf } from "./area.ts";
import { launchShooter } from "./page.ts";
import { Step } from "./step.ts";

const USAGE =
  "usage: node tools/shoot/screen.ts <loopback url> [--state <area>/<id>] [--size 1280x800] [--theme light|dark] [--out shot.png] [--click|--hover|--focus <css>] [--press <key>] [--type <text>] [--wait <ms>] [--scroll top|end], the steps in the order given, saved in the shoot folder of the temp dir";
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

const Args = z.object({
  url: z.url().refine((url) => LOOPBACK.has(new URL(url).hostname), "only a page served on this Mac"),
  state: z.string().optional(),
  size: z
    .string()
    .regex(/^\d+x\d+$/)
    .default("1280x800"),
  theme: z.enum(["light", "dark"]).default("light"),
  out: z
    .string()
    .regex(/^[\w.-]+\.png$/, "a file name ending in .png, never a path")
    .default("shot.png"),
});

const STEP_OF: Record<string, (value: string) => unknown> = {
  click: (at) => ({ do: "click", at }),
  focus: (at) => ({ do: "focus", at }),
  hover: (at) => ({ do: "hover", at }),
  press: (key) => ({ do: "press", key }),
  scroll: (to) => ({ do: "scroll", to: to === "end" ? "end" : 0 }),
  type: (text) => ({ do: "type", text }),
  wait: (ms) => ({ do: "wait", ms: Number(ms) }),
};

const many = { type: "string", multiple: true } as const;
const { positionals, values, tokens } = parseArgs({
  allowPositionals: true,
  tokens: true,
  options: {
    size: { type: "string" },
    theme: { type: "string" },
    out: { type: "string" },
    state: { type: "string" },
    click: many,
    focus: many,
    hover: many,
    press: many,
    scroll: many,
    type: many,
    wait: many,
  },
});
const fail = (error: z.ZodError): never => {
  console.error(`${z.prettifyError(error)}\n${USAGE}`);
  process.exit(2);
};
const args = Args.safeParse({ url: positionals[0], ...values });
const { url, size, theme, out, state: name } = args.success ? args.data : fail(args.error);
const flagged = tokens.flatMap((token) => {
  if (token.kind !== "option") return [];
  const step = STEP_OF[token.name];
  return step ? [step(token.value ?? "")] : [];
});
const asked = z.array(Step).safeParse(flagged);
const steps = asked.success ? asked.data : fail(asked.error);
const [width = 0, height = 0] = size.split("x").map(Number);
const picked = name ? findState(name).state : undefined;

const shooter = await launchShooter({ width, height });
try {
  const { png, refused } = await shooter.shoot({
    url: picked ? new URL(picked.path, url).href : url,
    theme,
    width,
    height,
    steps: [...(picked?.steps ?? []), ...steps],
    storage: picked ? storageOf(picked) : {},
    fullScreen: picked?.fullScreen,
  });
  const folder = join(tmpdir(), "shoot");
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, out), png);
  console.log(join(folder, out));
  if (refused.length) console.log(`refused, since a shot only reads: ${refused.join(", ")}`);
} catch (error) {
  if (!(error instanceof Refusal)) throw error;
  console.error(`shoot: ${error.message}`);
  process.exitCode = error.code;
} finally {
  shooter.stop();
}
