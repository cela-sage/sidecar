import { statSync } from "node:fs";
import { basename, dirname, join, sep } from "node:path";
import { uniq } from "es-toolkit";
import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";
import { andList } from "../../../shared/utils/text.ts";
import { EventSweep } from "../event/sweep.ts";
import { Issues, type IssueSpot } from "../issue/raise.ts";
import { Projects } from "./index.ts";

const Asked = z.object({ gone: z.array(z.string()) });

const LASTS_MS = 60_000;

const since = new Map<string, number>();

// macOS answers with an error for a folder it guards, so only one that is truly not there counts.
const isGone = (path: string): boolean => {
  try {
    return !statSync(path, { throwIfNoEntry: false });
  } catch {
    return false;
  }
};

// A drive that is not connected takes its folders with it and brings them back.
const isUnplugged = (path: string): boolean => {
  const [, root = "", drive] = path.split(sep);
  return root === "Volumes" && !!drive && isGone(join(sep, root, drive));
};

// A tool can move a folder away and back, so one is missing only once it has been gone for a minute.
const isMissing = (path: string): boolean => {
  if (!isGone(path) || isUnplugged(path)) {
    since.delete(path);
    return false;
  }
  const from = since.get(path) ?? Date.now();
  since.set(path, from);
  return Date.now() - from >= LASTS_MS;
};

const factsOf = ({ folders, key, name }: Project, gone: string[]): string => {
  const quoted = (path: string): string => `\`${path}\``;
  const beside = uniq(gone.map(dirname)).map((path) => quoted(`ls -lt "${path}"`));
  const change = `sidecar project folder ${key} --remove "<old>"`;
  const last =
    gone.length === folders.length
      ? ` ${name} keeps at least one folder, so when nothing of it is left, ask for another folder or whether to remove ${name}.`
      : "";
  return [
    `Sidecar can't find ${andList(gone.map(quoted))}, which ${name} works in. ${gone.length > 1 ? "They were" : "It was"} renamed, moved or deleted, and no agent can start there until ${name} knows the new place.`,
    `Look beside it first with ${andList(beside)}. Where a folder there is clearly the same one, by its files or its git remote, ask whether that is it.`,
    `Once ${SidecarConfig.user()} answered, and never before, run one command for each folder: \`${change} --add "<new>"\` where it has a new place, and the agents that worked there carry on in it, or \`${change}\` where it is gone for good.${last}`,
  ].join("\n\n");
};

const cardOf = (card: string, gone: string[]): string => {
  const user = SidecarConfig.user();
  const ask = JSON.stringify({ id: card, choices: ["<answer>", "<answer>"] });
  const names = andList(gone.map((path) => basename(path)));
  return `Text ${user} once, in one or two short lines: that you can't find ${names}, by name and never by path, and what you found instead. The answers go in \`ask\`, two or three of a few words each that say what you do next, the likeliest first: \`${ask}\`.`;
};

const look = async (project: Project): Promise<void> => {
  const { folders, key, name } = project;
  const spot: IssueSpot = { kind: "folder", about: key };
  const asked = Issues.of({ ...spot, schema: Asked })?.facts.gone ?? [];
  const gone = folders.filter((path) => (asked.includes(path) ? isGone(path) : isMissing(path)));
  const isMore = gone.some((path) => !asked.includes(path));
  if (asked.length && !gone.length) await Issues.over({ ...spot, line: `${name} has its folders again` });
  if (asked.length && isMore) await Issues.over({ ...spot, line: "Asked again below, since another one is gone" });
  if (!isMore) return;
  const words = (card: string): string => [factsOf(project, gone), cardOf(card, gone)].join("\n\n");
  await Issues.raise({ ...spot, project: key, facts: { gone }, words });
};

/** Has the project's Chief of Staff ask the user, once, where the folders went that are not there any more. */
const sweep = EventSweep.of({
  topics: ["projects.changed"],
  run: async () => {
    for (const project of Projects.list()) await look(project);
  },
  failure: "[project] could not look for missing folders",
});

export const MissingFolders = { sweep };
