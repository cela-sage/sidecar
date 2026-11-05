import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { Board } from "./board.ts";

const SESSION = "aaaaaaaa-0000-4000-8000-000000000000";
let home = "";
let was = "";
let dir = "";

const task = (id: string, status: string): void =>
  writeFileSync(
    join(dir, `${id}.json`),
    JSON.stringify({ id, subject: `Item ${id}`, description: "kept", status, blocks: ["9"], blockedBy: [] }),
  );

const onDisk = (id: string): Record<string, unknown> => JSON.parse(readFileSync(join(dir, `${id}.json`), "utf8"));

before(() => {
  home = mkdtempSync(join(tmpdir(), "board-"));
  was = process.env.CLAUDE_CONFIG_DIR ?? "";
  process.env.CLAUDE_CONFIG_DIR = home;
  dir = join(home, "tasks", SESSION);
  mkdirSync(dir, { recursive: true });
});

after(() => {
  if (was) process.env.CLAUDE_CONFIG_DIR = was;
  else delete process.env.CLAUDE_CONFIG_DIR;
  rmSync(home, { recursive: true, force: true });
});

test("a mark changes the status alone and leaves nothing beside the task", async () => {
  task("1", "pending");
  task("2", "pending");
  const marked = await Board.mark(SESSION, "1", "in_progress");
  assert.deepEqual(marked, { item: { id: "1", subject: "Item 1", status: "in_progress" } });
  assert.deepEqual(onDisk("1"), {
    id: "1",
    subject: "Item 1",
    description: "kept",
    status: "in_progress",
    blocks: ["9"],
    blockedBy: [],
  });
  assert.deepEqual(readdirSync(dir).toSorted(), ["1.json", "2.json"]);
});

test("an item Claude Code took away says so", async () => {
  assert.deepEqual(await Board.mark(SESSION, "77", "completed"), { deny: "gone" });
});

test("a task under Claude Code's own lock waits, and says it is busy when the lock stays", async () => {
  task("3", "pending");
  mkdirSync(join(dir, "3.json.lock"));
  assert.deepEqual(await Board.mark(SESSION, "3", "completed"), { deny: "busy" });
  assert.equal(onDisk("3").status, "pending");
  const waiting = Board.mark(SESSION, "3", "completed");
  rmdirSync(join(dir, "3.json.lock"));
  assert.ok("item" in (await waiting));
  assert.equal(onDisk("3").status, "completed");
});

test("Undo on the last item brings back the whole board after Claude Code deleted it", async () => {
  await Board.mark(SESSION, "2", "completed");
  await Board.mark(SESSION, "1", "completed");
  for (const name of ["1.json", "2.json", "3.json"]) rmSync(join(dir, name));
  assert.deepEqual(Board.of(SESSION), []);
  await Board.mark(SESSION, "1", "in_progress");
  assert.deepEqual(
    Board.of(SESSION).map(({ id, status }) => `${id} ${status}`),
    ["1 in_progress", "2 completed", "3 completed"],
  );
});
