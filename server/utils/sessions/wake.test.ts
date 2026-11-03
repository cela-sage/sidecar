import assert from "node:assert/strict";
import {
  appendFileSync,
  chmodSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createServer, type Server } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import { logFile, read } from "../../../lib/sidecar/events.ts";
import { SessionCommands } from "./commands.ts";
import { deliver } from "./inbox.ts";
import { Lifecycle } from "./lifecycle.ts";
import { Moves } from "./moves.ts";
import { entryOf } from "./registry.ts";

const FAKE = join(dirname(fileURLToPath(import.meta.url)), "__fixtures__", "resuming-claude.ts");
const ASLEEP = "cafe0000-1111-2222-3333-444444444444";
const OTHER = "cafe1111-1111-2222-3333-444444444444";
const NAMES = [
  "CLAUDE_CONFIG_DIR",
  "CLAUDE_BIN",
  "WAKE_HOME",
  "WAKE_LOG",
  "WAKE_PID",
  "WAKE_SOCKET",
  "SIDECAR_VERDICT_MS",
  "SIDECAR_MOD_MS",
] as const;

let home = "";
let work = "";
let server: Server;
const heard: string[] = [];
let answer: ((raw: string) => void) | undefined;
const was = Object.fromEntries(NAMES.map((name) => [name, process.env[name]]));

const resumes = (): { args: string[]; cwd: string; claudeVars: string[] }[] =>
  readFileSync(join(home, "resumes.log"), "utf8").trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));

before(async () => {
  home = realpathSync(mkdtempSync(join(tmpdir(), "wake-")));
  work = join(home, "work");
  mkdirSync(join(home, "sessions"));
  mkdirSync(work);
  writeFileSync(join(home, "resumes.log"), "");
  for (const id of [ASLEEP, OTHER]) {
    mkdirSync(join(home, "projects", "-wake"), { recursive: true });
    const said = { type: "user", cwd: work, message: { role: "user", content: "hello" } };
    writeFileSync(join(home, "projects", "-wake", `${id}.jsonl`), `${JSON.stringify(said)}\n`);
  }
  chmodSync(FAKE, 0o755);
  server = createServer((socket) =>
    socket.on("data", (chunk) => {
      heard.push(String(chunk));
      answer?.(String(chunk));
    }),
  );
  await new Promise<void>((ready) => server.listen(join(home, "inbox.sock"), ready));
  Object.assign(process.env, {
    CLAUDE_CONFIG_DIR: home,
    CLAUDE_BIN: FAKE,
    WAKE_HOME: home,
    WAKE_LOG: join(home, "resumes.log"),
    WAKE_PID: String(process.pid),
    WAKE_SOCKET: join(home, "inbox.sock"),
    SIDECAR_VERDICT_MS: "300",
    SIDECAR_MOD_MS: "0",
  });
});

after(() => {
  server.close();
  rmSync(home, { recursive: true, force: true });
  for (const name of NAMES) {
    const prior = was[name];
    if (prior) process.env[name] = prior;
    else delete process.env[name];
  }
});

test("two messages to a conversation no process runs wake it once, in its folder, and both land", async () => {
  const sent = await Promise.all([
    deliver({ key: "cafe0000", text: "first" }),
    deliver({ key: "cafe0000", text: "second" }),
  ]);
  assert.deepEqual(sent, [
    { delivered: true, session: "cafe0000" },
    { delivered: true, session: "cafe0000" },
  ]);
  assert.deepEqual(resumes(), [{ args: ["--bg", "--resume", ASLEEP], cwd: work, claudeVars: [] }]);
  await sleep(50);
  assert.match(heard.join(""), /first[\s\S]*second|second[\s\S]*first/);
});

test("a passive ask never starts a process, and neither does a key with no transcript", async () => {
  assert.deepEqual(await deliver({ key: "cafe1111", text: "stop", canWake: false }), {
    delivered: false,
    reason: "no-live-session",
  });
  assert.deepEqual(await deliver({ key: "feedbeef", text: "hello" }), { delivered: false, reason: "no-live-session" });
  assert.equal(resumes().length, 1);
});

test("a resume wakes an offline conversation without a message, announces online, and refuses an online one", async () => {
  assert.deepEqual(await Lifecycle.resume("cafe1111"), { key: "cafe1111", presence: "online" });
  assert.deepEqual(resumes().at(-1)?.args, ["--bg", "--resume", OTHER]);
  assert.deepEqual(read().events.at(-1)?.data, { key: "cafe1111", doing: false, asking: false, presence: "online" });
  await assert.rejects(Lifecycle.resume("cafe1111"), /already online/);
});

test("a key no job holds, with only a /clear and the sidecar's note, is never woken, and a resume says why", async () => {
  const rows = [
    { type: "user", cwd: work, isMeta: true, message: { role: "user", content: "<local-command-caveat>x" } },
    { type: "user", cwd: work, message: { role: "user", content: "<command-name>/clear</command-name>" } },
    { type: "user", cwd: work, isMeta: true, message: { role: "user", content: [{ type: "text", text: "You are still Jude" }] } },
  ];
  const path = join(home, "projects", "-wake", "cafe3333-1111-2222-3333-444444444444.jsonl");
  writeFileSync(path, `${rows.map((row) => JSON.stringify(row)).join("\n")}\n`);
  const before = resumes().length;
  assert.deepEqual(await deliver({ key: "cafe3333", text: "hello" }), { delivered: false, reason: "no-live-session" });
  await assert.rejects(Lifecycle.resume("cafe3333"), /no conversation to resume/);
  assert.equal(resumes().length, before);
});

test("a key a clear moved away is delivered where it went and never wakes, and a held process reads as before", async () => {
  const GONE = "cafe2222-1111-2222-3333-444444444444";
  writeFileSync(join(home, "projects", "-wake", `${GONE}.jsonl`), `${JSON.stringify({ type: "user", cwd: work })}\n`);
  Moves.record({ from: "cafe2222", to: "cafe1111" });
  assert.deepEqual(await deliver({ key: "cafe2222", text: "forwarded" }), { delivered: true, session: "cafe1111" });
  assert.equal(resumes().length, 2);

  Moves.hold({ pid: process.pid, id: GONE });
  assert.equal(entryOf("cafe2222")?.id, GONE);
  Moves.release(process.pid);
  assert.equal(entryOf("cafe2222")?.id, OTHER);
});

const landing =
  (enqueue: "now" | "late" | "never") =>
  (raw: string): void => {
    const content: string = JSON.parse(raw.split("\n")[1] ?? "{}").message?.content ?? "";
    const data = { key: "cafe1111", text: content.replace(/^\[\[sidecar[^\]]*\]\]\n/, "") };
    const landed = { topic: "message.landed", key: "cafe1111", at: new Date().toISOString(), data };
    appendFileSync(logFile(), `${JSON.stringify(landed)}\n`);
    const record = (): void =>
      appendFileSync(
        join(home, "projects", "-wake", `${OTHER}.jsonl`),
        `${JSON.stringify({ type: "queue-operation", operation: "enqueue" })}\n`,
      );
    if (enqueue === "now") record();
    if (enqueue === "late") setTimeout(record, 2500);
  };

test("a message Claude Code keeps comes back delivered, a repeat it drops with no notice comes back dropped, and a control never waits", async () => {
  answer = landing("now");
  assert.deepEqual(await deliver({ key: "cafe1111", text: "yes" }), { delivered: true, session: "cafe1111" });
  answer = landing("never");
  assert.deepEqual(await deliver({ key: "cafe1111", text: "yes" }), { delivered: false, reason: "dropped-as-repeat" });
  const stop = JSON.stringify({ do: "stop" });
  assert.deepEqual(await deliver({ key: "cafe1111", text: stop, canWake: false }), { delivered: true, session: "cafe1111" });
  answer = undefined;
});

test("a kept message whose enqueue record comes seconds after it landed, as under load, still comes back delivered", async () => {
  answer = landing("late");
  assert.deepEqual(await deliver({ key: "cafe1111", text: "go on" }), { delivered: true, session: "cafe1111" });
  answer = undefined;
});

test("a process whose mod has not reported gets no frame, and its report under the key it started on counts after a move", async () => {
  const file = join(home, "sessions", `${process.pid}.json`);
  const entry = readFileSync(file, "utf8");
  writeFileSync(file, JSON.stringify({ ...JSON.parse(entry), startedAt: Date.now() }));
  const stop = JSON.stringify({ do: "stop" });
  const before = heard.length;
  assert.deepEqual(await deliver({ key: "cafe1111", text: stop, canWake: false }), {
    delivered: false,
    reason: "mod-not-ready",
  });
  await sleep(50);
  assert.equal(heard.length, before);
  SessionCommands.answer("cafe2222", []);
  assert.deepEqual(await deliver({ key: "cafe1111", text: stop, canWake: false }), {
    delivered: true,
    session: "cafe1111",
  });
  writeFileSync(file, entry);
});
