import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Channels } from "../channels/index.ts";
import { ChannelSync } from "../channels/sync.ts";
import { Assistant } from "./assistant.ts";
import { refreshJobs } from "./jobs.ts";
import { Spawn } from "./spawn.ts";

const home = realpathSync(mkdtempSync(join(tmpdir(), "spawn-")));
const was = { ...process.env };
const heard: string[] = [];
const board = join(home, "sidecar", "artifacts", "board.md");
const log = join(home, "start.log");
const FAKE = join(dirname(fileURLToPath(import.meta.url)), "__fixtures__", "starting-claude.ts");
let server: Server;

const stamp = (state: string): void =>
  writeFileSync(
    board,
    `<!-- artifact\nslug:    board\ntitle:   Board\nproject: cela\nstate:   ${state}\n-->\n# Board\n`,
  );

const launches = (): { args: string[]; cwd: string }[] =>
  readFileSync(log, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));

const until = async (what: string, done: () => boolean, ms = 5000): Promise<void> => {
  for (const end = Date.now() + ms; !done(); await sleep(25)) assert.ok(Date.now() < end, `${what} did not come in ${ms}ms`);
};

const noted = (): string[] =>
  heard.splice(0).map((raw) => JSON.parse(raw.split("\n")[1] ?? "{}").message?.content ?? "");

before(async () => {
  Object.assign(process.env, {
    CLAUDE_CONFIG_DIR: home,
    CLAUDE_BIN: FAKE,
    START_LOG: log,
    START_HOME: home,
    START_PID: String(process.pid),
    SIDECAR_VERDICT_MS: "0",
  });
  mkdirSync(join(home, "sessions"), { recursive: true });
  mkdirSync(join(home, "sidecar", "artifacts"), { recursive: true });
  writeFileSync(log, "");
  writeFileSync(
    join(home, "sidecar", "config.json"),
    JSON.stringify({ projects: [{ key: "cela", name: "Cela", token: "Cela", folder: home }] }),
  );
  stamp("running");
  const socketPath = join(home, "dd000001.sock");
  server = createServer((socket) => socket.on("data", (chunk) => heard.push(String(chunk))));
  await new Promise<void>((ready) => server.listen(socketPath, ready));
  writeFileSync(join(home, "sessions", `${process.pid}.token.key`), "t");
  const lead = { sessionId: "dd000001-1111-2222-3333-444444444444", name: "[Cela] DL plan", cwd: home };
  writeFileSync(
    join(home, "sessions", "lead.json"),
    JSON.stringify({ ...lead, pid: process.pid, messagingSocketPath: socketPath, updatedAt: 1 }),
  );
});

after(() => {
  server.close();
  process.env = was;
});

test("a /spawn in a workstream posts the ask as the handover, starts an Individual Contributor and notes the Domain Lead", async () => {
  const spawned = await Spawn.start({ text: "  rework the row menu order\nand add a test ", slug: "board" });
  assert.deepEqual(spawned, { key: "aabbccdd", role: "IC" });

  const [run] = launches();
  const prompt = run?.args.at(-1) ?? "";
  assert.deepEqual(run?.args.slice(0, -1), [
    ...["--bg", "--agent", "individual-contributor", "--name", "[Cela] IC board rework the row menu order"],
    ...["--model", "sonnet", "--effort", "xhigh", "--"],
  ]);
  assert.match(
    prompt,
    /^I spawned you from the sidecar with \/spawn, as an Individual Contributor on the workstream board of Cela\./,
  );
  assert.match(prompt, /sidecar task board channel.*--task board/s);
  assert.match(prompt, /board\.md/);
  assert.ok(prompt.endsWith("posted there as your handover:\n\nrework the row menu order\nand add a test"));
  assert.equal(run?.cwd, home);

  await refreshJobs();
  await until("the join line", () => ChannelSync.refold("board").joined.has("aabbccdd"));
  const channel = Channels.read("board");
  assert.deepEqual(
    channel.lines.flatMap((line) => (line.kind === "post" ? [[line.by, line.text]] : [])),
    [["YOU", "rework the row menu order\nand add a test"]],
  );
  assert.deepEqual(
    channel.lines.flatMap((line) => (line.kind === "join" && line.key === "aabbccdd" ? [line.by] : [])),
    ["YOU"],
  );

  const [note] = noted();
  assert.match(
    note ?? "",
    /I just spawned an Individual Contributor on sonnet xhigh in the workstream board \(aabbccdd\)/,
  );
  assert.match(note ?? "", /there is nothing for you to do/);
});

test("opus and sl in front pick the model and the seat, and a Solution Lead takes the slug in its title", async () => {
  await Spawn.start({ text: "OPUS look at the lane", slug: "board" });
  await Spawn.start({ text: "sl design the board", slug: "board" });
  const [, opus, sl] = launches();
  assert.deepEqual(opus?.args.slice(0, -1), [
    ...["--bg", "--agent", "individual-contributor", "--name", "[Cela] IC board look at the lane"],
    ...["--model", "opus", "--effort", "xhigh", "--"],
  ]);
  assert.deepEqual(sl?.args.slice(0, -1), [
    ...["--bg", "--agent", "solution-lead", "--name", "[Cela] SL board design the board"],
    ...["--model", "opus", "--effort", "xhigh", "--"],
  ]);
  assert.match(sl?.args.at(-1) ?? "", /as the Solution Lead on the workstream board/);
});

test("outside a workstream it starts a plain conversation in the project, and a Solution Lead has no place there", async () => {
  await sleep(100);
  noted();
  const spawned = await Spawn.start({ text: "- fix a\n- fix b", project: "cela" });
  assert.deepEqual(spawned, { key: "aabbccdd" });
  assert.deepEqual(launches().at(-1)?.args, [
    ...["--bg", "--name", "[Cela] fix a fix b"],
    ...["--model", "sonnet", "--effort", "xhigh", "--", "- fix a\n- fix b"],
  ]);
  await sleep(100);
  assert.match(noted()[0] ?? "", /I just spawned a conversation on sonnet xhigh in Cela/);
  await assert.rejects(Spawn.start({ text: "sl design it", project: "cela" }), /needs one/);
});

test("the Assistant starts named from what you typed, so the title hook never forces a second reply", async () => {
  await Assistant.start({
    text: "About the conversation [Cela] DL plan (dd000001):\n\nsummarize me what leo did today",
    typed: "summarize me what leo did today",
  });
  assert.deepEqual(launches().at(-1)?.args.slice(0, -1), [
    ...["--bg", "--agent", "executive-assistant", "--name", "[meta] EA summarize me what leo did", "--"],
  ]);
});

test("an empty prompt and an archived workstream start nothing", async () => {
  const count = launches().length;
  await assert.rejects(Spawn.start({ text: "opus", slug: "board" }), /needs a prompt/);
  stamp("archived");
  await assert.rejects(Spawn.start({ text: "do it", slug: "board" }), /archived/);
  assert.equal(launches().length, count);
});
