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

export const Pieces = z.object({
  own: z.array(z.string()),
  records: z.array(z.string()),
  chats: z.array(z.string()),
  unsaved: z.array(z.string()),
});
export type Pieces = z.infer<typeof Pieces>;

export interface Agents {
  count: number;
  keys: string[];
}

const SCRATCH = "tmp";
const MEMORY = "memory";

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

const awakeOf = (keys: string[]): number =>
  uniq(runningEntries().map(({ id }) => keyOf(id))).filter((key) => keys.includes(key)).length;

const own = (): string[] => under(ownFiles());

export const World = { agentsIn, awakeOf, find, own };
