import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import z from "zod";
import { Refusal } from "../../lib/refusal.ts";
import type { OnboardReport, ProjectProposal } from "../../shared/types/project.ts";
import type { Project } from "../../shared/types/workstream/state.ts";
import { filled } from "../../shared/utils/filled.ts";
import { Palette } from "../../shared/utils/look/palette.ts";
import { Voices } from "../../shared/utils/project/voice.ts";
import { Args } from "../args.ts";
import { ServerCall } from "../client.ts";

const USAGE = `usage: sidecar project new
       sidecar project onboard <key> [--told "<the user's words>"]
       sidecar project remove <key> --reason "<why>"
       sidecar project rename <key> "<name>" | tag <key> <tag> | icon <key> <ink-icon> | image <key> <path>
       sidecar project draw <key> "<what the icon shows>"
       sidecar project color <key> <auto | #rrggbb | color>
       sidecar project lead <key> <auto | name>
       sidecar project voice <key> <${Voices.NAMES.join(" | ")} | "<how the user wants it to text>">
       sidecar project folder <key> [--add <path> | --remove <path> | --remove <old> --add <new>]
New opens New project in the user's window, where they pick its folders. Chief of Staff runs it when they ask.
Onboard reads a project again: its folders, face, domains and teams are kept, Opus xhigh offers domains where it has none and a home for each team with none, and writes a scope for every level that has none. An agent runs it only with --told. This is how the user onboards a project again: they ask the Project Lead.
Remove asks the user to remove a project, on one Touch ID: every conversation of the project stops, its teams and domains are archived, and its folders stay. Touch ID opens on their Mac right away, naming you, what goes and your reason, and the command waits up to a minute for the answer and says it. When they miss it, it waits for them as a notification with Try again and Dismiss, the command says so, and you hear the answer as a message. Unless they just asked for it, ask them in words first. After a no, the same ask from you is refused for 5 minutes with no prompt, or until they write to you. Only Chief of Staff or its Project Lead asks it. The user's own terminal removes it at once, with no reason.
Draw has Claude draw the project an icon of its own in Ink's style, of what the words say, such as "a girl with long hair", or change the one it drew before.
Color changes what the project's lead, its little ones and its icon wear: six hex digits after a #, or one of ${Palette.COLORS.join(", ")}, which stays whatever the logo becomes. Auto goes back to the color Claude took from the project's logo, and where the lead wears it already, has Claude look at the logo again and waits for the color it finds.
Lead gives the project's lead another name, one word nobody else there has, or with auto one that Sidecar picks. It keeps its chat and what it knows.
Voice changes how the lead texts: real is short, warm and has opinions, hype is excited, straight has no filler, nerdy loves details and cheeky teases the work, or what the user asked for in their own words.
Folder with both puts the new one in the old one's place, which is how a folder that was renamed or moved is followed: the project's image and the agents that worked there move along.
Folder with no path opens the folder picker in the user's window, for when they name no folder.
Rename, tag, icon, draw, image, color, lead, voice and folder change the project at once, when the user asks: Chief of Staff any project, a Project Lead only its own.`;

const POLL_MS = 3000;

const Reply = z.custom<{ proposal?: ProjectProposal; report?: OnboardReport }>();
const Changed = z.custom<Project>();

const FIELDS: Record<string, string> = {
  rename: "name",
  tag: "token",
  icon: "icon",
  draw: "drawn",
  image: "image",
  color: "color",
  lead: "lead",
  voice: "voice",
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

interface FolderChange {
  add?: string;
  remove?: string;
}

const change = async (project: string, fields: object): Promise<number> => {
  const { name, token, folders, lead } = await ServerCall.ask({
    path: "project/change",
    body: { project, ...fields },
    reply: Changed,
    isOnce: true,
  });
  console.log(`${name} (${token}): ${folders.join(", ")}`);
  if (lead) {
    const { color, picked, voice } = lead;
    console.log(`lead: ${lead.name}`);
    console.log(`color: ${picked ?? `auto, ${color ?? "still being looked for"}`}`);
    if (voice) console.log(`voice: ${voice.told ?? voice.name}`);
  }
  return 0;
};

const folder = (project: string, { add, remove }: FolderChange): Promise<number> => {
  if (!add && !remove) return ServerCall.say("project/folders", { project });
  return change(project, { ...(add ? { added: resolve(add) } : {}), ...(remove ? { removed: resolve(remove) } : {}) });
};

const fieldOf = (verb: string, value?: string): object | undefined => {
  const field = FIELDS[verb];
  if (!field) return undefined;
  if (!value) throw new Refusal(USAGE, 2);
  if (verb === "color" && !Palette.Given.safeParse(value).success)
    throw new Refusal(
      `there is no color ${value}. Auto, six hex digits after a #, or one of: ${Palette.COLORS.join(", ")}`,
      2,
    );
  return { [field]: verb === "image" ? resolve(value) : value };
};

const onboard = async (project: string, told?: string): Promise<number> => {
  const call = (more: object, isOnce = false): Promise<{ proposal?: ProjectProposal; report?: OnboardReport }> =>
    ServerCall.ask({
      path: "project/onboard",
      body: { project, ...filled({ told }), ...more },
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

const run = async (argv: string[]): Promise<number> => {
  const { positionals, values } = Args.read(argv, { text: ["add", "reason", "remove", "told"] });
  const [verb = "", key, value] = positionals;
  if (verb === "new") return ServerCall.say("project/new", {});
  if (!key) throw new Refusal(USAGE, 2);
  if (verb === "remove")
    return ServerCall.say("project/remove", { targets: [key], ...filled({ reason: values.reason }) });
  if (verb === "folder") return folder(key, values);
  const field = fieldOf(verb, value);
  if (field) return change(key, field);
  if (verb !== "onboard") throw new Refusal(USAGE, 2);
  return onboard(key, values.told);
};

export const ProjectCommand = { run };
