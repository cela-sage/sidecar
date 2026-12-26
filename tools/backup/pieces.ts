import { existsSync, lstatSync } from "node:fs";
import { join, relative } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-sqlite";
import { minBy, uniq } from "es-toolkit";
import z from "zod";
import { Disk } from "../../lib/disk.ts";
import { isDir, isInside, listDir, stemOf } from "../../lib/file.ts";
import { Git } from "../../lib/git.ts";
import { configRoot, realOf, Sidecar } from "../../lib/sidecar/paths.ts";
import { documents, entries } from "../../server/db/schema.ts";
import { Moves } from "../../server/utils/conversation/list/move.ts";
import {
  filesOf,
  folderSlug,
  isSessionId,
  jobsHome,
  keyOf,
  projectsHome,
} from "../../server/utils/conversation/list/paths.ts";
import { runningEntries } from "../../server/utils/conversation/list/registry.ts";
import { SleeperFiles } from "../../server/utils/sleeper/files.ts";
import { Seating } from "../../server/utils/team/seating.ts";

/** What a backup holds beside the database, each a path under Claude's config folder that is copied whole. */
export const Pieces = z.object({
  /** Sidecar's own files. */
  own: z.array(z.string()),
  /** What Claude Code keeps of each agent, which lists it and lets it wake. */
  records: z.array(z.string()),
  chats: z.array(z.string()),
  /** Checkouts in the agents' scratch folders whose work is saved nowhere else. */
  unsaved: z.array(z.string()),
});
export type Pieces = z.infer<typeof Pieces>;

export interface Agents {
  /** How many Claude Code can still wake, since a dismissed one keeps its seat in the database. */
  count: number;
  /** Every key they had, since each may have left files under its own. */
  keys: string[];
}

const SCRATCH = "tmp";
const MEMORY = "memory";

// What Sidecar makes again by itself, and what is this Mac's rather than a project's.
const LEFT_OUT = new Set([
  "build-design-checkout.log",
  "build-queue",
  "build.log",
  "cli-secret",
  "head-build",
  "log",
  "models",
  "probes",
  "python",
  "server.held",
  "server.lock",
  "server.log",
  "sidecar.db",
  "sidecar.db-shm",
  "sidecar.db-wal",
  "try",
  "update",
]);

const ownFiles = (): string[] => {
  const pages = Sidecar.artifacts();
  if (!isInside(Sidecar.home(), pages))
    throw new Error(`Sidecar keeps its pages in ${pages}, and a backup holds only what is in ${Sidecar.home()}`);
  const files = listDir(Sidecar.home())
    .filter((name) => !LEFT_OUT.has(name))
    .map((name) => join(Sidecar.home(), name));
  const link = files.find((path) => lstatSync(path).isSymbolicLink());
  if (link) throw new Error(`${link} is a link, and a backup would hold the link without the files behind it`);
  return files;
};

const recordsOf = (key: string): string[] => {
  const job = join(jobsHome(), key);
  const kept = listDir(job).filter((name) => name !== SCRATCH);
  const beside = filesOf(key).filter((path) => path !== job && !isInside(Sidecar.home(), path) && existsSync(path));
  return [...kept.map((name) => join(job, name)), ...beside];
};

// The leads run in Sidecar's own folder, so what Claude Code remembers there is theirs, and in a repository it is the user's too.
const chatsOf = (keys: Set<string>): string[] => {
  const leads = folderSlug(realOf(join(Sidecar.home(), "projects")));
  return listDir(projectsHome()).flatMap((slug) =>
    listDir(join(projectsHome(), slug))
      .filter((name) => {
        const id = stemOf(name);
        return isSessionId(id) ? keys.has(keyOf(id)) : name === MEMORY && slug.startsWith(leads);
      })
      .map((name) => join(projectsHome(), slug, name)),
  );
};

// A worktree or a submodule is nothing without the repository it belongs to, which can be in the same scratch folder.
const repositoryOf = async (checkout: string, scratch: string): Promise<string[]> => {
  const git = await Git.ask(checkout, "rev-parse", "--path-format=absolute", "--git-common-dir");
  const path = git && join(scratch, relative(realOf(scratch), realOf(git)));
  return path && isInside(scratch, path) ? [path] : [];
};

const unsavedOf = async (key: string): Promise<string[]> => {
  const scratch = join(jobsHome(), key, SCRATCH);
  const work = isDir(scratch) ? await SleeperFiles.unsavedIn(scratch) : [];
  if (!work.length) return [];
  const checkouts = await Disk.checkoutsIn(scratch);
  const needed = await Promise.all(work.map(async ({ path }) => [path, ...(await repositoryOf(path, scratch))]));
  const whole = (path: string): string =>
    minBy(
      checkouts.filter((one) => isInside(one, path)),
      (one) => one.length,
    ) ?? path;
  return uniq(needed.flat().map(whole));
};

const under = (paths: string[]): string[] => paths.map((path) => relative(configRoot(), path));

/** Everything of Sidecar's and of these agents as it is on disk now. */
const find = async (keys: string[]): Promise<Pieces> => {
  const unsaved: string[] = [];
  for (const key of keys) unsaved.push(...(await unsavedOf(key)));
  return {
    own: own(),
    records: under(keys.flatMap(recordsOf)),
    chats: under(chatsOf(new Set(keys))),
    unsaved: under(unsaved),
  };
};

/** The agents a copy of the database names. */
const agentsIn = (database: string): Agents => {
  const client = new DatabaseSync(database, { readOnly: true });
  try {
    const db = drizzle({ client });
    const seats = db.select({ key: documents.key }).from(documents).where(eq(documents.kind, Seating.KIND)).all();
    const moves = db
      .select({ body: entries.body })
      .from(entries)
      .where(eq(entries.stream, Moves.STREAM))
      .orderBy(entries.id)
      .all();
    const trail = Moves.trail(moves.map(({ body }) => Moves.Move.parse(body)));
    const chains = uniq(seats.map(({ key }) => trail.latest(key))).map(trail.before);
    const isKept = (chain: string[]): boolean => chain.some((key) => existsSync(join(jobsHome(), key, "state.json")));
    return { count: chains.filter(isKept).length, keys: uniq(chains.flat()) };
  } finally {
    client.close();
  }
};

/** How many of these agents run right now. */
const awakeOf = (keys: string[]): number =>
  uniq(runningEntries().map(({ id }) => keyOf(id))).filter((key) => keys.includes(key)).length;

/** Sidecar's own files as they are now, without the database. */
const own = (): string[] => under(ownFiles());

export const World = { agentsIn, awakeOf, find, own };
