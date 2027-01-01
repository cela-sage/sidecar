import { home } from "./home.ts";
import assert from "node:assert/strict";
import { appendFileSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, test } from "node:test";
import { Git } from "../lib/git.ts";
import { configRoot, Sidecar } from "../lib/sidecar/paths.ts";
import { open } from "../server/db/connection.ts";
import { documents, entries, limitCurves, spendHours } from "../server/db/schema.ts";
import { Moves } from "../server/utils/conversation/list/move.ts";
import { filesOf, folderSlug, jobsHome, projectsHome, registryHome } from "../server/utils/conversation/list/paths.ts";
import { Seating } from "../server/utils/team/seating.ts";
import { Backups } from "../tools/backup/store.ts";

const AGENT = "aaaaaaaa";
const BEFORE_A_CLEAR = "bbbbbbbb";
const HIRED_LATER = "cccccccc";
const REMOTE = join(home, "remote.git");

let live: ReturnType<typeof open>;

const write = (path: string, text: string): void => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};

const idOf = (key: string): string => `${key}-0000-4000-8000-000000000000`;
const chatOf = (key: string): string => join(projectsHome(), "-repo", `${idOf(key)}.jsonl`);
const pageOf = (name: string): string => join(Sidecar.home(), "artifacts", `${name}.md`);
const scratch = (...path: string[]): string => join(jobsHome(), AGENT, "tmp", ...path);

const hire = (key: string): void => {
  for (const path of filesOf(key)) write(join(path, "state.json"), key);
  write(chatOf(key), `${key} says hello\n`);
  live
    .insert(documents)
    .values({ kind: Seating.KIND, key, at: 1, value: { role: "IC", project: "maps" } })
    .run();
};

const leaveUnsavedWork = async (): Promise<void> => {
  const repository = scratch("repository");
  await Git.read(home, "init", "-q", "--bare", REMOTE);
  await Git.read(home, "clone", "-q", REMOTE, repository);
  await Git.read(repository, "config", "user.name", "An agent");
  await Git.read(repository, "config", "user.email", "agent@example.com");
  await Git.read(repository, "commit", "-q", "--allow-empty", "-m", "pushed");
  await Git.read(repository, "push", "-q", "origin", "HEAD");
  await Git.read(repository, "worktree", "add", "-q", scratch("worktree"));
  write(scratch("worktree", "unsaved.md"), "on no remote");
};

const rows = (): string => {
  const database = new DatabaseSync(join(Sidecar.home(), "sidecar.db"), { readOnly: true });
  const tables = ["documents", "entries", "limit_curves", "spend_hours"].map((table) =>
    database.prepare(`SELECT * FROM ${table}`).all(),
  );
  database.close();
  return JSON.stringify(tables);
};

const isCompared = (path: string): boolean =>
  !path.startsWith(basename(Sidecar.backups())) &&
  !path.includes(`${sep}.git${sep}`) &&
  !basename(path).startsWith("sidecar.db");

const everything = (): Map<string, string> => {
  const files = readdirSync(configRoot(), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(configRoot(), join(entry.parentPath, entry.name)))
    .filter(isCompared);
  const held = new Map(files.map((path) => [path, readFileSync(join(configRoot(), path), "utf8")]));
  return held.set("the database", rows());
};

const lostSince = (before: Map<string, string>): string[] => {
  const now = everything();
  return [...before.keys()].filter((path) => now.get(path) !== before.get(path));
};

beforeEach(async () => {
  live = open();
  hire(AGENT);
  write(chatOf(BEFORE_A_CLEAR), "what it said before the clear\n");
  live
    .insert(entries)
    .values({ stream: Moves.STREAM, at: "", body: { from: BEFORE_A_CLEAR, to: AGENT } })
    .run();
  const marks = [
    { at: 1, percentUsed: 12 },
    { at: 2, percentUsed: 37.6 },
  ];
  live
    .insert(limitCurves)
    .values({ startedAt: 1, kind: "five_hour", model: "", endsAt: 3, percentUsed: 38, marks })
    .run();
  const used = { output: 5, input: 4, writtenShort: 3, writtenLong: 2, cacheReads: 1, usd: 0.5, workedMs: 60_000 };
  const replies = new Map([["0a1b2c3d4e5f", 5]]);
  live
    .insert(spendHours)
    .values({ hour: 0, conversation: AGENT, model: "opus", ...used, project: "maps", replies })
    .run();
  write(join(projectsHome(), folderSlug(join(Sidecar.home(), "projects", "maps")), "memory", "MEMORY.md"), "a lead's");
  write(join(Sidecar.home(), "config.json"), "{}");
  write(join(Sidecar.home(), "a-later-version", "kept.md"), "kept");
  write(pageOf("plan"), "the first plan");
  await leaveUnsavedWork();
});

afterEach(() => {
  live.$client.close();
  for (const path of [configRoot(), REMOTE]) rmSync(path, { force: true, recursive: true });
});

test("a restore brings back everything that was deleted, with the work no remote holds", async () => {
  const before = everything();
  const backup = await Backups.make();
  for (const name of readdirSync(configRoot()))
    if (name !== basename(Sidecar.backups())) rmSync(join(configRoot(), name), { recursive: true });

  await Backups.putBack(backup);

  assert.deepEqual(lostSince(before), []);
  assert.equal(await Git.read(scratch("worktree"), "status", "--porcelain"), "?? unsaved.md\n");
});

test("a restore keeps what it replaces, so it can be undone", async () => {
  const before = everything();
  const backup = await Backups.make();
  live.delete(documents).run();
  live.delete(limitCurves).run();
  live.delete(spendHours).run();
  hire(HIRED_LATER);
  appendFileSync(chatOf(AGENT), "and one more thing\n");
  write(pageOf("plan"), "the second plan");
  write(pageOf("later"), "a new page");
  write(scratch("worktree", "later.md"), "newer work");
  const later = everything();

  const replaced = await Backups.putBack(backup);

  assert.deepEqual(lostSince(before), []);
  assert.equal(readFileSync(scratch("worktree", "later.md"), "utf8"), "newer work");
  assert.ok(replaced);
  await Backups.putBack(replaced);
  assert.deepEqual(lostSince(later), []);
});

test("a damaged backup is refused before it replaces anything", async () => {
  const backup = await Backups.make();
  const before = everything();
  rmSync(join(Sidecar.backups(), backup.name, relative(configRoot(), chatOf(AGENT))));

  await assert.rejects(Backups.putBack(backup), /has lost its/);

  assert.deepEqual(lostSince(before), []);
});

test("a backup that would miss something fails instead of looking finished", async () => {
  symlinkSync(home, join(Sidecar.home(), "elsewhere"));

  await assert.rejects(Backups.make(), /is a link/);

  assert.deepEqual(Backups.all(), []);
});

test("an awake agent is counted, whether only the backup or only Sidecar still knows it", async () => {
  const backup = await Backups.make();
  live.delete(documents).run();
  live.delete(limitCurves).run();
  live.delete(spendHours).run();
  hire(HIRED_LATER);
  for (const key of [AGENT, HIRED_LATER]) {
    write(join(registryHome(), "one.json"), JSON.stringify({ pid: process.pid, sessionId: idOf(key) }));
    assert.equal(Backups.awakeUnder(backup), 1);
  }
});
