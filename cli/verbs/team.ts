import { Refusal } from "../../lib/refusal.ts";
import { Args } from "../args.ts";
import { ServerCall } from "../client.ts";
import { filled } from "../../shared/utils/filled.ts";

const USAGE = `usage: sidecar team new "<name>" --domain <d> --scope <file|-> [--project <key>]
       sidecar team rename <slug> "<name>" [--project <key>]
       sidecar team move <slug> --domain <d> [--project <key>]
       sidecar team seats <slug> --seat AL|IC [--model <m>] [--effort <e>] [--line <n|500k|1m>] [--project <key>]
       sidecar team dismiss <slug>... --reason "<why>" [--project <key>]
A Domain Lead runs new, rename, move and seats in its own project, and a Project Lead in its own project. Each raises a yes or no in the domain's channel, and the change lands on the user's ✅. Run by the user, it lands at once.
move has Sidecar write the rules of both domains and of the team again, for who owns what now, and a rule that may have been edited stays as it is.
seats sets the model, the effort and the line that the team's Accountable Lead or Individual Contributors start on, over their role's terms, and with none of the three it puts that seat back on its role's terms.
new takes the team's scope from a Markdown file, or stdin with -, which becomes its rule under "# <name>": an "**Owns:**" line on what lands in the team, which is when a ticket goes to it, a "**Leaves to others:**" line on what it does not do and where that goes, and then "## Rules" with what no CLAUDE.md on its path says.
dismiss asks the user to remove each team's Accountable Lead and Individual Contributors and archive it, all on one Touch ID. Touch ID opens on their Mac right away, naming you, what goes and your reason, and the command waits up to a minute for the answer and says it. When they miss it, it waits for them as a notification with Try again and Dismiss, the command says so, and you hear the answer as a message. Unless they just asked for it, ask them in words first. After a no, the same ask from you is refused for 5 minutes with no prompt, or until they write to you. A Project Lead asks about any team of its own project and a Domain Lead about the teams of its own domain. The user's own terminal lands it at once, with no reason.`;

interface Values {
  domain?: string;
  effort?: string;
  line?: string;
  model?: string;
  project?: string;
  reason?: string;
  scope?: string;
  seat?: string;
}

const needs = (word: string | undefined, what: string): string => {
  if (word?.trim()) return word;
  throw new Refusal(`${what} is missing\n\n${USAGE}`, 2);
};

const scopeOf = (given?: string): string => Args.textOf(needs(given, "--scope, the team's scope,"));

const SIZES: Record<string, number> = { "": 1, k: 1000, m: 1_000_000 };

const lineOf = (given?: string): number | undefined => {
  if (!given) return undefined;
  const [, count, unit = ""] = /^(\d+)([km]?)$/i.exec(given.trim()) ?? [];
  if (!count)
    throw new Refusal(`--line is a number of tokens, such as 500k or 1m, and this is ${given}\n\n${USAGE}`, 2);
  return Number(count) * (SIZES[unit.toLowerCase()] ?? 1);
};

const seatOf = (given?: string): string => {
  const seat = needs(given, "--seat").toUpperCase();
  if (seat === "AL" || seat === "IC") return seat;
  throw new Refusal(`--seat is AL or IC, and this is ${given}\n\n${USAGE}`, 2);
};

const ASKS: Record<string, (words: string[], values: Values) => object> = {
  new: (words, { domain, scope }) => ({
    verb: "new",
    name: needs(words.join(" "), "the name"),
    domain: needs(domain, "--domain"),
    scope: scopeOf(scope),
  }),
  rename: ([slug, ...words]) => ({
    verb: "rename",
    slug: needs(slug, "the team"),
    name: needs(words.join(" "), "the name"),
  }),
  dismiss: (slugs, { reason }) => ({
    verb: "dismiss",
    targets: [needs(slugs[0], "the team"), ...slugs.slice(1)],
    ...filled({ reason }),
  }),
  move: ([slug], { domain }) => ({ verb: "move", slug: needs(slug, "the team"), domain: needs(domain, "--domain") }),
  seats: ([slug], { seat, model, effort, line }) => ({
    verb: "seats",
    slug: needs(slug, "the team"),
    seat: seatOf(seat),
    ...filled({ model, effort }),
    ...(line ? { line: lineOf(line) } : {}),
  }),
};

const run = async (argv: string[]): Promise<number> => {
  const { positionals, values } = Args.read(argv, {
    text: ["domain", "effort", "line", "model", "project", "reason", "scope", "seat"],
  });
  const [verb = "", ...words] = positionals;
  const asked = ASKS[verb];
  if (!asked) throw new Refusal(USAGE, 2);
  return ServerCall.say("team", { ...asked(words, values), ...filled({ project: values.project }) });
};

export const TeamCommand = { run };
