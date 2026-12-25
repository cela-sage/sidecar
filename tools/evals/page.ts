import type { Check } from "./measure.ts";
import type { Moment, Texted } from "./moment.ts";

export interface Run {
  moment: Moment;
  as: string;
  texted: Texted[];
  checks: Check[];
  failed?: string;
  isAsked?: boolean;
}

const lineOf = ({ text = "", attached = [], react = [] }: Texted): string =>
  [react.join(" "), text, ...attached.map(({ kind, ...one }) => `[${kind}] ${Object.values(one).join(" ")}`)]
    .filter(Boolean)
    .join("\n");

const quoted = (texted: Texted[]): string => texted.map(lineOf).join("\n\n").replace(/^/gm, "> ");

const missedOf = ({ checks }: Run): Check[] => checks.filter(({ miss }) => miss);

const runOf = (run: Run): string[] => {
  if (run.failed) return [`### ${run.as}, did not run`, run.failed];
  const misses = missedOf(run).map(({ rule, miss }) => `- ✗ ${rule}: ${miss}`);
  return [`### ${run.as}`, run.texted.length ? quoted(run.texted) : "Nothing sent", misses.join("\n")];
};

const momentOf = ({ name, seat, voice, heard }: Moment, runs: Run[]): string[] => [
  `## ${name}`,
  `${seat}, ${voice} voice, was told: **${heard}**`,
  ...runs.flatMap(runOf),
];

/** Every text as it was sent, under the message it answers, because a verdict means little until the words are read. */
const of = (moments: Moment[], runs: Run[]): string =>
  [
    "# How the agents text",
    ...moments.flatMap((one) =>
      momentOf(
        one,
        runs.filter(({ moment }) => moment === one),
      ),
    ),
  ]
    .filter(Boolean)
    .join("\n\n")
    .concat("\n");

export const Page = { of, missedOf };
