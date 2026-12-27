import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { basename, join, relative } from "node:path";
import { uniq } from "es-toolkit";
import { homePath, isInside } from "../../../lib/file.ts";
import { Projects } from "../../../lib/project/store.ts";
import { Pace } from "../../../lib/pace.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { andList, plural } from "../../../shared/utils/text.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { hasJob } from "../conversation/list/jobs.ts";
import { Moves } from "../conversation/list/move.ts";
import { filesOf, jobsHome } from "../conversation/list/paths.ts";
import { Presences } from "../conversation/list/presence.ts";
import { endProcess, holderOf, removeSession, stopSession } from "../conversation/process/removal.ts";
import { SleeperFiles } from "../sleeper/files.ts";
import { Seating } from "../team/seating.ts";

const ENDS_MS = 20_000;
const MOST_NAMED = 2;

const awake = (): string[] => {
  const presenceOf = Presences.snapshot();
  return [...Seating.all().keys()].filter((key) => presenceOf(key) === "online");
};

const all = (): string[] => uniq([...awake(), ...[...Seating.all().keys()].filter(hasJob)]);

const whoIs = (key: string): string => {
  const project = Projects.find(Seating.of(key)?.project)?.name;
  return project ? `${Faces.nameOf(key)} in ${project}` : Faces.nameOf(key);
};

const unsaved = async (key?: string): Promise<string[]> => {
  if (!key)
    return (await SleeperFiles.unsavedIn(Sidecar.home())).map(({ path, what }) => `${what} in ${homePath(path)}`);
  const work = await SleeperFiles.unsaved(key);
  if (!work.length) return [];
  if (work.length > MOST_NAMED) return [`${whoIs(key)}: unsaved work in ${plural(work.length, "folder")}`];
  const scratch = SleeperFiles.scratchOf(key);
  const folderOf = (path: string): string =>
    relative(scratch.find((dir) => isInside(dir, path)) ?? "", path) || basename(path);
  return [`${whoIs(key)}: ${andList(work.map(({ path, what }) => `${what} in ${folderOf(path)}`))}`];
};

const endPrograms = async (dir: string): Promise<void> => {
  const isFree = await Pace.until(
    async () => {
      const pid = await holderOf(dir);
      if (!pid) return true;
      if (!(await endProcess(pid))) process.kill(pid, "SIGKILL");
      return false;
    },
    { every: 100, within: ENDS_MS },
  );
  if (!isFree) throw new Refusal(`A program still runs in ${homePath(dir)}, so the rest of Sidecar stays`);
};

// Claude Code keeps an agent whose worktree has changes, and forgets it once its job folder is gone, which leaves the worktree.
const forget = async (key: string, jobs: string[]): Promise<string | undefined> => {
  if (!(await removeSession(key)).refused) return undefined;
  for (const job of jobs) await rm(job, { force: true, recursive: true });
  return (await removeSession(key)).refused;
};

const remove = async (key: string): Promise<string> => {
  if (!Seating.of(key)) throw new Refusal(`${key} is not one of Sidecar's agents`, 2);
  const name = Faces.nameOf(key);
  const keys = Moves.before(key);
  const jobs = keys.map((one) => join(jobsHome(), one)).filter((path) => existsSync(path));
  const stopped = await stopSession(key);
  if (stopped.refused) throw new Refusal(`${name} did not stop, so the rest of Sidecar stays: ${stopped.refused}`);
  for (const job of jobs) {
    await endPrograms(job);
    await SleeperFiles.discard(join(job, "tmp"));
  }
  const refused = await forget(key, jobs);
  if (refused) throw new Refusal(`${name} could not be removed, so the rest of Sidecar stays: ${refused}`);
  for (const path of keys.flatMap((one) => filesOf(one))) await rm(path, { force: true, recursive: true });
  return name;
};

export const UninstallAgents = { all, awake, remove, unsaved, whoIs };
