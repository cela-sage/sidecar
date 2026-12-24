import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import pLimit from "p-limit";
import z from "zod";
import { errorText } from "../../lib/text.ts";
import { answer } from "./agent.ts";
import { judge } from "./judge.ts";
import { Measure } from "./measure.ts";
import type { Moment } from "./moment.ts";
import { Moments } from "./moments/index.ts";
import { Page, type Run } from "./page.ts";

const USAGE = `usage: pnpm evals [--only teased,stop] [--times 3] [--out <folder>] [--examples]
  plays made-up chats to real agents on this checkout's prompts and checks how they text
  --examples  checks the good and the dull reply each chat ships with, which no agent has to write`;
const AT_ONCE = 4;
// A text differs from run to run, so a chat holds when two runs of three do.
const ENOUGH = 2 / 3;

const Args = z.object({
  only: z
    .string()
    .transform((names) => names.split(",").filter(Boolean))
    .optional(),
  times: z.coerce.number().int().positive().default(1),
  out: z.string().default(join(tmpdir(), "sidecar-evals")),
  examples: z.boolean().default(false),
});

interface Play {
  moment: Moment;
  as: string;
  run: () => Promise<Run>;
}

const { values } = parseArgs({
  options: {
    only: { type: "string" },
    times: { type: "string" },
    out: { type: "string" },
    examples: { type: "boolean" },
  },
});
const args = Args.safeParse(values);
const all = Object.values(Moments).flat();
const unknown = args.data?.only?.filter((name) => all.every((moment) => moment.name !== name)) ?? [];
if (!args.success || unknown.length) {
  console.error(`${args.error ? z.prettifyError(args.error) : `no chat is named ${unknown.join(", ")}`}\n${USAGE}`);
  process.exit(2);
}
const { only, times, out, examples } = args.data;
const moments = all.filter(({ name }) => !only || only.includes(name));
mkdirSync(out, { recursive: true });

const live = async (moment: Moment, as: string): Promise<Run> => {
  const { acts, isAsked, trace } = await answer(moment);
  writeFileSync(join(out, `${moment.name}-${as}.jsonl`), trace);
  const texted = acts.flatMap((act) => (act.kind === "texted" ? [act.texted] : []));
  const measured = [...Measure.heard(moment, texted), ...Measure.turn(moment, acts), ...Measure.texts(moment, texted)];
  return { moment, as, texted, isAsked, checks: [...measured, ...(await judge(moment, texted))] };
};

const example = async (moment: Moment, as: "good" | "dull"): Promise<Run> => {
  const texted = moment[as];
  const measured = [...Measure.heard(moment, texted), ...Measure.texts(moment, texted)];
  return { moment, as, texted, checks: [...measured, ...(await judge(moment, texted))] };
};

const playsOf = (moment: Moment): Play[] =>
  examples
    ? (["good", "dull"] as const).map((as) => ({ moment, as, run: () => example(moment, as) }))
    : Array.from({ length: times }, (_, at) => `${at + 1}`).map((as) => ({ moment, as, run: () => live(moment, as) }));

const limit = pLimit(AT_ONCE);
const played = async ({ moment, as, run }: Play): Promise<Run> => {
  const done = await limit(run).catch((error: unknown): Run => ({
    moment,
    as,
    texted: [],
    checks: [],
    failed: errorText(error),
  }));
  console.error(`${done.failed ? "did not run" : "read"}  ${moment.name} ${as}`);
  return done;
};

const runs = await Promise.all(moments.flatMap(playsOf).map(played));
const page = join(out, examples ? "examples.md" : "texts.md");
writeFileSync(page, Page.of(moments, runs));

const isRight = (run: Run): boolean => (run.as === "dull") === Page.missedOf(run).length > 0;
const isIgnored = (run: Run): boolean => Page.missedOf(run).some(({ rule }) => rule === Measure.HEARD);
const needed = (ran: number): number => (examples ? ran : Math.ceil(ran * ENOUGH));

const whyOf = (run: Run): string[] =>
  run.as === "dull" ? ["it passed"] : Page.missedOf(run).map(({ rule, miss }) => `${rule}: ${miss}`);

const holds = (moment: Moment): boolean => {
  const ran = runs.filter((run) => run.moment === moment && !run.failed);
  const right = ran.filter(isRight);
  const isHeld = ran.length > 0 && right.length >= needed(ran.length) && (examples || !ran.some(isIgnored));
  console.log(`${isHeld ? "✓" : "✗"} ${moment.name}, ${right.length} of ${ran.length}`);
  for (const run of ran.filter((one) => !isRight(one)))
    for (const why of whyOf(run)) console.log(`    ${run.as}: ${why}`);
  return isHeld;
};

const held = moments.filter(holds);
const lost = runs.filter(({ failed }) => failed);
for (const { moment, as, failed } of lost) console.log(`did not run: ${moment.name} ${as}, ${failed}`);
const again = runs.filter(({ isAsked }) => isAsked).length;
if (again)
  console.log(`${again} of ${runs.length} turns cost one more round, since Claude Code asked for closing words`);
console.log(`${held.length} of ${moments.length} hold, every text is in ${page}`);
process.exitCode = lost.length ? 2 : Number(held.length < moments.length);
