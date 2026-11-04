import assert from "node:assert/strict";
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { Board } from "./board.ts";
import { Worked } from "./worked.ts";

const SLUG = "-work";
let home = "";
let was = "";
let serial = 0;

interface Conversation {
  key: string;
  id: string;
  path: string;
  add: (...rows: object[]) => void;
}

const conversation = (): Conversation => {
  serial += 1;
  const key = `a${String(serial).padStart(7, "0")}`;
  const id = `${key}-0000-4000-8000-000000000000`;
  const path = join(home, "projects", SLUG, `${id}.jsonl`);
  writeFileSync(path, "");
  return { key, id, path, add: (...rows) => appendFileSync(path, rows.map((one) => `${JSON.stringify(one)}\n`).join("")) };
};

const at = (seconds: number): string => new Date(1_800_000_000_000 + seconds * 1000).toISOString();

const user = (seconds: number, text: string): object => ({
  type: "user",
  timestamp: at(seconds),
  message: { role: "user", content: text },
});

const assistant = (
  seconds: number,
  id: string,
  { output = 10, text = "said", stop }: { output?: number; text?: string; stop?: string } = {},
): object => ({
  type: "assistant",
  timestamp: at(seconds),
  message: {
    id,
    role: "assistant",
    model: "claude-test",
    content: [{ type: "text", text }],
    stop_reason: stop ?? null,
    usage: { input_tokens: 100, output_tokens: output, cache_read_input_tokens: 500, cache_creation_input_tokens: 50 },
  },
});

const ended = (seconds: number, durationMs: number): object => ({
  type: "system",
  subtype: "turn_duration",
  timestamp: at(seconds),
  durationMs,
});

before(() => {
  home = mkdtempSync(join(tmpdir(), "worked-"));
  was = process.env.CLAUDE_CONFIG_DIR ?? "";
  process.env.CLAUDE_CONFIG_DIR = home;
  mkdirSync(join(home, "projects", SLUG), { recursive: true });
});

after(() => {
  if (was) process.env.CLAUDE_CONFIG_DIR = was;
  else delete process.env.CLAUDE_CONFIG_DIR;
  rmSync(home, { recursive: true, force: true });
});

test("a finished turn counts each message once at its largest and takes Claude Code's own time", () => {
  const one = conversation();
  one.add(
    user(0, "hello"),
    assistant(1, "m1", { output: 3 }),
    assistant(2, "m1", { output: 40, stop: "tool_use" }),
    assistant(3, "m2", { output: 60, stop: "end_turn" }),
    ended(4, 3500),
  );
  const [turn] = Worked.of(one.key);
  assert.equal(turn?.own, 100);
  assert.equal(turn?.ms, 3500);
  assert.equal(turn?.newInput, 300);
  assert.equal(turn?.cacheReads, 1000);
  assert.equal(turn?.isStopped, false);
  assert.equal(turn?.isOpen, false);
  assert.equal(turn?.until, Date.parse(at(4)));
});

test("a stopped message counts what it had said, and the turn its finished steps as written", () => {
  const one = conversation();
  one.add(
    user(0, "go"),
    assistant(1, "m1", { output: 50, stop: "tool_use" }),
    assistant(9, "m2", { output: 3, text: "x".repeat(800) }),
    user(20, "next"),
  );
  const [turn] = Worked.of(one.key);
  assert.equal(turn?.isStopped, true);
  assert.equal(turn?.own, 250);
  assert.equal(turn?.ms, 9000);
});

test("a turn that answered with no duration row is not called stopped", () => {
  const one = conversation();
  one.add(user(0, "go"), assistant(4, "m1", { output: 7, stop: "end_turn" }), user(9, "next"));
  const [turn] = Worked.of(one.key);
  assert.equal(turn?.isStopped, false);
  assert.equal(turn?.ms, 4000);
});

test("the last turn stays open until something closes it", () => {
  const one = conversation();
  one.add(user(0, "go"), assistant(1, "m1", { output: 3 }));
  const [turn] = Worked.of(one.key);
  assert.equal(turn?.isOpen, true);
  assert.equal(turn?.isStopped, true);
});

test("a message with no reply tells nothing", () => {
  const one = conversation();
  one.add(user(0, "go"), user(5, "and again"));
  assert.deepEqual(Worked.of(one.key), []);
});

test("an interruption closes the turn at its own time", () => {
  const one = conversation();
  one.add(user(0, "go"), assistant(1, "m1", { output: 3 }), user(6, "[Request interrupted by user]"));
  const [turn] = Worked.of(one.key);
  assert.equal(turn?.isStopped, true);
  assert.equal(turn?.isOpen, false);
  assert.equal(turn?.until, Date.parse(at(6)));
});

test("a message written twice does not split its turn", () => {
  const one = conversation();
  one.add(user(0, "go"), assistant(1, "m1", { output: 5 }), user(2, "go"), assistant(3, "m2", { output: 5, stop: "end_turn" }), ended(4, 4000));
  const rows = Worked.of(one.key);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.own, 10);
});

test("a turn with no message of its own, woken by a notification, opens at its first reply", () => {
  const one = conversation();
  one.add(assistant(7, "m1", { output: 5, stop: "end_turn" }), ended(8, 1000));
  const [turn] = Worked.of(one.key);
  assert.equal(turn?.at, Date.parse(at(7)));
  assert.equal(turn?.own, 5);
});

test("only what grew is read again, and the turn it closes is told", () => {
  const one = conversation();
  one.add(user(0, "go"), assistant(1, "m1", { output: 5 }));
  assert.equal(Worked.of(one.key)[0]?.isOpen, true);
  one.add(assistant(2, "m2", { output: 6, stop: "end_turn" }), ended(3, 3000));
  const rows = Worked.of(one.key);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.own, 11);
  assert.equal(rows[0]?.isOpen, false);
});

const writeAgent = (one: Conversation, id: string, rows: object[], where = "", hasMeta = true): void => {
  const dir = join(one.path.replace(/\.jsonl$/, ""), "subagents", where);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `agent-${id}.jsonl`), rows.map((row) => JSON.stringify(row)).join("\n"));
  if (hasMeta) writeFileSync(join(dir, `agent-${id}.meta.json`), JSON.stringify({ agentType: "Explore", description: "Read" }));
};

test("an agent's tokens belong to the turn that started it, even when it ends later", () => {
  const one = conversation();
  one.add(
    user(0, "first"),
    assistant(1, "m1", { output: 10, stop: "end_turn" }),
    ended(2, 2000),
    user(100, "second"),
    assistant(101, "m2", { output: 20, stop: "end_turn" }),
    ended(102, 2000),
  );
  writeAgent(one, "aaa1", [assistant(1, "x1", { output: 30 }), assistant(150, "x2", { output: 40 })]);
  writeAgent(one, "aaa2", [assistant(101, "y1", { output: 7 })], "workflows/wf_1");
  const [first, second] = Worked.of(one.key);
  assert.equal(first?.agents, 1);
  assert.equal(first?.agentTokens, 70);
  assert.equal(first?.newInput, 150 + 300);
  assert.equal(second?.agents, 1);
  assert.equal(second?.agentTokens, 7);
  assert.equal(Worked.spentBy(one.key).get("aaa1"), 70);
  assert.deepEqual(Worked.metaOf(one.key, "aaa1"), { agentType: "Explore", description: "Read" });
});

test("a side question's file has no meta, so it is no agent", () => {
  const one = conversation();
  one.add(user(0, "go"), assistant(1, "m1", { output: 10, stop: "end_turn" }), ended(2, 2000));
  writeAgent(one, "aside_question-1", [assistant(1, "x1", { output: 99 })], "", false);
  writeAgent(one, "agent-journal", [assistant(1, "x1", { output: 99 })], "", false);
  assert.equal(Worked.of(one.key)[0]?.agents, 0);
});

test("a turn's cost joins it by when it ended and stays there", () => {
  const one = conversation();
  one.add(
    user(0, "first"),
    assistant(1, "m1", { stop: "end_turn" }),
    ended(2, 2000),
    user(100, "second"),
    assistant(101, "m2", { stop: "end_turn" }),
    ended(102, 2000),
  );
  Worked.heardCost(one.key, 1.25, Date.parse(at(3)));
  Worked.heardCost(one.key, 0.5, Date.parse(at(103)));
  const [first, second] = Worked.of(one.key);
  assert.equal(first?.usd, 1.25);
  assert.equal(second?.usd, 0.5);
});

test("the branch is the newest named one, and a detached head names none", () => {
  const one = conversation();
  one.add({ ...user(0, "go"), gitBranch: "main" });
  assert.equal(Worked.placeOf(one.key).branch, "main");
  one.add({ ...assistant(1, "m1"), gitBranch: "HEAD" });
  assert.equal(Worked.placeOf(one.key).branch, undefined);
});

test("a request shows on the branch it was opened from and leaves when the branch changes", () => {
  const one = conversation();
  one.add({ ...user(0, "go"), gitBranch: "feature" });
  one.add({ type: "pr-link", prNumber: 12, prUrl: "https://github.com/a/b/pull/12", prRepository: "a/b", timestamp: at(1) });
  assert.deepEqual(Worked.placeOf(one.key).request, { label: "#12", url: "https://github.com/a/b/pull/12" });
  one.add({ type: "pr-link", prNumber: 34, prUrl: "https://gitlab.com/a/b/-/merge_requests/34", prRepository: "a/b", timestamp: at(2) });
  assert.equal(Worked.placeOf(one.key).request?.label, "!34");
  one.add({ ...assistant(3, "m1"), gitBranch: "main" });
  assert.equal(Worked.placeOf(one.key).request, undefined);
});

test("the board reads one file per item, in order, and skips what it cannot read", () => {
  const dir = join(home, "tasks", "board-session");
  mkdirSync(dir, { recursive: true });
  const write = (id: string, body: object): void => writeFileSync(join(dir, `${id}.json`), JSON.stringify(body));
  write("10", { id: "10", subject: "Ten", status: "pending", blocks: [], blockedBy: [] });
  write("2", { id: "2", subject: "Two", activeForm: "Doing two", status: "in_progress" });
  write("3", { id: "3", subject: "Three", status: "deleted" });
  writeFileSync(join(dir, ".lock"), "");
  assert.deepEqual(Board.of("board-session"), [
    { id: "2", subject: "Two", status: "in_progress", doing: "Doing two" },
    { id: "10", subject: "Ten", status: "pending" },
  ]);
  assert.deepEqual(Board.of("no-such-session"), []);
});
