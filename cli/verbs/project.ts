import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/refusal.ts";
import type { OnboardReport, ProjectProposal } from "../../shared/types/project.ts";
import type { Project } from "../../shared/types/workstream/state.ts";
import { filled } from "../../shared/utils/filled.ts";
import { ServerCall } from "../client.ts";

const USAGE = `usage: sidecar project onboard <key> [--told "<the user's words>"]
       sidecar project remove <key> --reason "<why>"
       sidecar project rename <key> "<name>" | tag <key> <tag> | icon <key> <ink-icon> | image <key> <path>
       sidecar project draw <key> "<what the icon shows>"
       sidecar project folder <key> --add <path> | --remove <path>
Onboard reads a project again: its folders, face, domains and teams are kept, Opus xhigh offers domains where it has none and a home for each team with none, and writes a scope for every level that has none. An agent runs it only with --told. This is how the user onboards a project again: they ask the Chief of Staff.
Remove asks the user to remove a project, as one ask with one Touch ID, and returns at once: every conversation of the project stops, its teams and domains are archived, and its folders stay. Only a Chief of Staff asks it. You hear the answer as a message. The user's own terminal removes it at once, with no reason.
Draw has Claude draw the project an icon of its own in Ink's style, of what the words say, such as "a girl with long hair", or change the one it drew before.
Rename, tag, icon, draw, image and folder change the project at once: a Chief of Staff changes only its own project, when the user asks.`;

const POLL_MS = 3000;

const Reply = z.custom<{ proposal?: ProjectProposal; report?: OnboardReport }>();
const Said = z.object({ said: z.string() });
const Changed = z.custom<Project>();

const FIELDS: Record<string, string> = {
  rename: "name",
  tag: "token",
  icon: "icon",
  draw: "drawn",
  image: "image",
};

const listed = (title: string, rows: string[]): string[] =>
  rows.length ? [`${title}:`, ...rows.map((row) => `  ${row}`)] : [];

const printed = ({
  project,
  domainsOpened,
  teamsMoved,
  teamsWithoutHome,
  written,
  kept,
  emojis,
}: OnboardReport): string =>
  [
    `onboarded ${project}`,
    ...listed(
      "domains opened",
      domainsOpened.map(({ slug, title }) => `${title}  #${slug}`),
    ),
    ...listed(
      "teams moved",
      teamsMoved.map(({ slug, domain }) => `#${slug} to ${domain}`),
    ),
    ...listed("teams with no home", teamsWithoutHome),
    ...listed(
      "emoji",
      emojis.map(({ name, emoji }) => `${emoji} ${name}`),
    ),
    ...listed(
      "rules written",
      written.map(({ level, name }) => `${level} ${name}`),
    ),
    ...listed(
      "rules kept as they are",
      kept.map(({ level, name }) => `${level} ${name}`),
    ),
  ].join("\n");

const remove = async (project: string, reason?: string): Promise<number> => {
  const { said } = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/project/remove",
    body: { session: ServerCall.sessionOf(), targets: [project], ...filled({ reason }) },
    reply: Said,
    isOnce: true,
  });
  console.log(said);
  return 0;
};

interface FolderChange {
  add?: string;
  remove?: string;
}

const change = async (project: string, fields: object): Promise<number> => {
  const { name, token, folders } = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/project/change",
    body: { session: ServerCall.sessionOf(), project, ...fields },
    reply: Changed,
    isOnce: true,
  });
  console.log(`${name} (${token}): ${folders.join(", ")}`);
  return 0;
};

const folderOf = ({ add, remove }: FolderChange): object => {
  if (!add && !remove) throw new Refusal(USAGE, 2);
  return { ...(add ? { added: resolve(add) } : {}), ...(remove ? { removed: resolve(remove) } : {}) };
};

const fieldOf = (verb: string, value?: string): object | undefined => {
  const field = FIELDS[verb];
  if (!field) return undefined;
  if (!value) throw new Refusal(USAGE, 2);
  return { [field]: verb === "image" ? resolve(value) : value };
};

const onboard = async (project: string, told?: string): Promise<number> => {
  const call = (more: object, isOnce = false): Promise<{ proposal?: ProjectProposal; report?: OnboardReport }> =>
    ServerCall.post({
      address: ServerCall.loopback,
      path: "/api/cli/project/onboard",
      body: { session: ServerCall.sessionOf(), project, ...filled({ told }), ...more },
      reply: Reply,
      isOnce,
    });
  const started = (await call({}, true)).proposal;
  if (!started) throw new Refusal("Sidecar did not start the proposal");
  let job = started;
  let said = "";
  while (job.phase === "reading" || job.phase === "proposing") {
    await sleep(POLL_MS);
    job = (await call({ id: job.id })).proposal ?? job;
    const now = `${job.phase}, ${job.reads.filter((one) => one.state === "read").length} of ${job.reads.length} read, ${job.domains.filter((one) => one.scope).length} domains written`;
    if (now !== said) console.error(now);
    said = now;
  }
  if (job.phase === "failed") throw new Refusal(`the proposal did not finish: ${job.failure ?? "no reason given"}`);
  const report = (await call({ id: job.id, isApplied: true }, true)).report;
  if (!report) throw new Refusal("Sidecar did not apply the proposal");
  console.log(printed(report));
  return 0;
};

const verbOf = async (argv: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      told: { type: "string" },
      reason: { type: "string" },
      add: { type: "string" },
      remove: { type: "string" },
    },
  });
  const [verb = "", key, value] = positionals;
  if (!key) throw new Refusal(USAGE, 2);
  if (verb === "remove") return remove(key, values.reason);
  if (verb === "folder") return change(key, folderOf(values));
  const field = fieldOf(verb, value);
  if (field) return change(key, field);
  if (verb !== "onboard") throw new Refusal(USAGE, 2);
  return onboard(key, values.told);
};

const run = (argv: string[]): Promise<number> =>
  verbOf(argv).catch((error: unknown) => {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    return error.code;
  });

export const ProjectCommand = { run };
