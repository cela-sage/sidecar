import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import z from "zod";
import type { DomainsListed, TeamSeats } from "../../shared/types/workstream/lane.ts";
import { filled } from "../../shared/utils/filled.ts";
import { Refusal } from "../../lib/refusal.ts";
import { Palette } from "../../shared/utils/look/palette.ts";
import { ServerCall } from "../client.ts";

const USAGE = `usage: sidecar domain new "<name>" --project <key> --scope <file|-> [--note "<line>"]
       sidecar domain rename <project-domain> "<name>"
       sidecar domain emoji <project-domain> "<emoji>"
       sidecar domain icon <project-domain> <ink-icon>
       sidecar domain draw <project-domain> "<what the icon shows>"
       sidecar domain color <project-domain> <color>
       sidecar domain wear <project-domain> "<what its lead is or wears>"
       sidecar domain dismiss <project-domain>... --reason "<why>" [--project <key>]
       sidecar domain list --project <key>
A domain holds a project's teams, and its channel is #<project>-<domain>. Opening, renaming and giving one an emoji or an icon is the user's, or their project's own Chief of Staff's when the user asks it. icon takes an Ink icon by its name, such as code or spark, which the tree draws in place of the emoji, and an empty one gives back the default the domain's name picks. draw has Claude draw a new icon in Ink's style of what the words say, such as "a cat", or change the one it drew before. color gives everyone in the domain one of ${Palette.COLORS.join(", ")}, and the domain that had it takes the old one. wear has Claude draw what the words say, such as "a castle", on the domain's lead, which takes a minute or two. new takes the domain's scope from a Markdown file, or stdin with -, which becomes its rule under "# <name>": an "**Owns:**" line on what lands in the domain, a "**Leaves to others:**" line on what it does not do and where that goes, and then "## Rules". dismiss asks the user to remove each domain's Domain Lead and Solution Lead and archive it, as one ask with one Touch ID, and is refused while a team still sits in one. A Chief of Staff asks about the domains of its own project, and hears the answer as a message. The user's own terminal lands it at once, with no reason.`;

const Slug = z.object({ slug: z.string() });
const Said = z.object({ said: z.string() });
const Listed = z.custom<DomainsListed>();

const seatsOf = (seats: TeamSeats[]): string =>
  seats.map(({ seat, held, cap }) => `${held} of ${cap} ${seat}`).join(", ");

const scopeLine = (owns?: string): string => (owns ? `Owns: ${owns}` : "no scope yet");

const printed = ({ project, domains }: DomainsListed): string[] => {
  if (!domains.length) return [`${project} has no domains yet`];
  return domains.flatMap(({ slug, title, note, owns, teams }) => [
    `${title}  #${slug}${note ? `  ${note}` : ""}`,
    `  ${scopeLine(owns)}`,
    ...teams.flatMap((team) => [
      `  ${team.title}  #${team.slug}  ${seatsOf(team.seats)}`,
      `    ${scopeLine(team.owns)}`,
    ]),
  ]);
};

const ask = (path: string, body: object): Promise<{ slug: string }> =>
  ServerCall.ask({
    path: `domain/${path}`,
    body,
    reply: Slug,
    isOnce: true,
  });

export interface DomainOpenedOptions {
  name: string;
  project: string;
  note?: string;
  scope?: string;
}

const opened = async ({ name, project, note, scope: from }: DomainOpenedOptions): Promise<number> => {
  if (!from) throw new Refusal(`--scope, the domain's scope, is missing\n\n${USAGE}`, 2);
  const scope = readFileSync(from === "-" ? 0 : from, "utf8");
  console.log((await ask("new", { name, project, scope, ...filled({ note }) })).slug);
  return 0;
};

const renamed = async (given: string, title: string): Promise<number> => {
  console.log(`${(await ask("rename", { given, title })).slug} is named ${title}`);
  return 0;
};

const emojied = async (given: string, emoji: string): Promise<number> => {
  console.log(`${(await ask("emoji", { given, emoji })).slug} ${emoji ? `shows ${emoji}` : "shows no emoji"}`);
  return 0;
};

const iconed = async (given: string, icon: string): Promise<number> => {
  console.log(
    `${(await ask("icon", { given, icon })).slug} ${icon ? `draws ${icon}` : "draws the default for its name"}`,
  );
  return 0;
};

const drawn = async (given: string, told: string): Promise<number> => {
  console.log(`${(await ask("draw", { given, told })).slug} has the new icon`);
  return 0;
};

const colored = async (given: string, said: string): Promise<number> => {
  const color = said.toLowerCase();
  if (!Palette.COLORS.some((one) => one === color))
    throw new Refusal(`there is no color ${said}. One of: ${Palette.COLORS.join(", ")}`, 2);
  console.log(`${(await ask("color", { color, given })).slug} is ${color}`);
  return 0;
};

const dressed = async (given: string, told: string): Promise<number> => {
  console.log(`${(await ask("wear", { given, told })).slug}'s lead wears ${told}`);
  return 0;
};

interface DomainDismissedOptions {
  targets: string[];
  project?: string;
  reason?: string;
}

const dismissed = async ({ targets, project, reason }: DomainDismissedOptions): Promise<number> => {
  const { said } = await ServerCall.ask({
    path: "domain/dismiss",
    body: {
      targets,
      ...filled({ project, reason }),
    },
    reply: Said,
    isOnce: true,
  });
  console.log(said);
  return 0;
};

const listed = async (project: string): Promise<number> => {
  const reply = await ServerCall.ask({
    path: "domain/list",
    body: { project },
    reply: Listed,
  });
  console.log(printed(reply).join("\n"));
  return 0;
};

const run = async (argv: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      project: { type: "string" },
      note: { type: "string" },
      reason: { type: "string" },
      scope: { type: "string" },
    },
  });
  const [verb, ...words] = positionals;
  if (verb === "rename" && words[0] && words[1]) return renamed(words[0], words.slice(1).join(" "));
  if (verb === "emoji" && words[0]) return emojied(words[0], words[1] ?? "");
  if (verb === "icon" && words[0]) return iconed(words[0], words[1] ?? "");
  if (verb === "draw" && words[1]) return drawn(words[0] ?? "", words.slice(1).join(" "));
  if (verb === "color" && words[1]) return colored(words[0] ?? "", words[1]);
  if (verb === "wear" && words[1]) return dressed(words[0] ?? "", words.slice(1).join(" "));
  if (verb === "dismiss" && words[0])
    return dismissed({ targets: words, project: values.project, reason: values.reason });
  if (!values.project || (verb !== "new" && verb !== "list")) throw new Refusal(USAGE, 2);
  return verb === "new"
    ? opened({ name: words.join(" "), project: values.project, note: values.note, scope: values.scope })
    : listed(values.project);
};

export const DomainCommand = { run };
