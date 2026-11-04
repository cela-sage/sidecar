import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import * as Events from "../../../lib/sidecar/events.ts";
import { Faces } from "../sessions/faces.ts";
import { deliver } from "../sessions/inbox.ts";
import { refreshJobs } from "../sessions/jobs.ts";
import { Moves } from "../sessions/moves.ts";
import { Spawns } from "../sessions/spawns.ts";
import { NoticeFeeds } from "../notices/index.ts";
import { TaskLane } from "../tasks/lane.ts";
import { Channels } from "./index.ts";
import { ChannelStore } from "./store.ts";

const PAUSE_MS = 450;
const home = realpathSync(mkdtempSync(join(tmpdir(), "channel-")));
const was = { ...process.env };
const heard = new Map<string, string[]>();
const servers: Server[] = [];
const task = join(home, "sidecar", "artifacts", "board.md");
mkdirSync(join(home, "sidecar"), { recursive: true });
writeFileSync(
  join(home, "sidecar", "config.json"),
  JSON.stringify({
    projects: [
      { key: "cela", name: "Cela", token: "Cela", folder: home },
      { key: "ac", name: "Acme", token: "Acme", folder: home },
      { key: "meta", name: "meta", token: "meta", folder: home },
      { key: "trips", name: "Trips", token: "Trips", folder: home },
    ],
  }),
);

const ALIVE = {
  dd000001: "[Cela] DL plan",
  dd000002: "[Cela] SL board design",
  dd000003: "[Cela] IC board lane",
  dd000005: "[Acme] IC rebase acme-ui",
  dd000006: "[meta] EA triage",
  dd000008: "[meta] IC tidy rules",
  dd000009: "[Trips] IC trip plan",
};
const [DL, SL, LANE, DESK, NELL, EA, REVIEW, RULES, TRIP] = [
  "dd000001",
  "dd000002",
  "dd000003",
  "dd000004",
  "dd000005",
  "dd000006",
  "dd000007",
  "dd000008",
  "dd000009",
];
// Names are unique in a project only, so these clash across projects the way drawn ones can.
const FACES = [
  { key: DESK, project: "cela", name: "Desk", icon: 1 },
  { key: NELL, project: "ac", name: "Desk", icon: 2 },
  { key: RULES, project: "meta", name: "Twin", icon: 3 },
  { key: TRIP, project: "trips", name: "Twin", icon: 4 },
];
const FAKE = join(dirname(fileURLToPath(import.meta.url)), "..", "sessions", "__fixtures__", "resuming-claude.ts");

const stamp = (state: string): void =>
  writeFileSync(
    task,
    `<!-- artifact\nslug:    board\ntitle:   Board\nproject: cela\nstate:   ${state}\n-->\n# Board\n`,
  );

const asIc = { by: LANE, who: "IC" as const };
const nameOf = (key: string): string => Faces.all().get(key)?.name ?? "";
const asYou = { by: "YOU", who: "YOU" as const };

const got = async (key: string): Promise<string[]> => {
  await sleep(30);
  const said = heard.get(key) ?? [];
  heard.set(key, []);
  return said.map((raw) => JSON.parse(raw.split("\n")[1] ?? "{}").message?.content ?? "");
};

const until = async (done: () => boolean): Promise<void> => {
  for (let tries = 0; tries < 250 && !done(); tries++) await sleep(20);
};

const listen = async (key: string): Promise<string> => {
  const socketPath = join(home, `${key}.sock`);
  const server = createServer((socket) => socket.on("data", (chunk) => heard.get(key)?.push(String(chunk))));
  await new Promise<void>((ready) => server.listen(socketPath, ready));
  servers.push(server);
  heard.set(key, []);
  return socketPath;
};

const idOf = (key: string): string => `${key}-1111-2222-3333-444444444444`;

before(async () => {
  const agents = [
    { sessionId: idOf(DESK), id: DESK, state: "done", name: "[Cela] IC board desk", cwd: home },
    {
      ...{ sessionId: idOf(REVIEW), id: REVIEW, pid: process.pid, kind: "background", state: "working" },
      ...{ name: "[Cela] IC board review", cwd: home, startedAt: Date.now() - 60_000 },
    },
  ];
  Object.assign(process.env, {
    CLAUDE_CONFIG_DIR: home,
    CLAUDE_BIN: FAKE,
    SIDECAR_VERDICT_MS: "0",
    SIDECAR_REACTION_DEBOUNCE_MS: "150",
    SIDECAR_MOD_MS: "0",
    WAKE_HOME: home,
    WAKE_LOG: join(home, "resumes.log"),
    WAKE_PID: String(process.pid),
    WAKE_SOCKET: await listen(REVIEW),
    WAKE_AGENTS: JSON.stringify(agents),
  });
  mkdirSync(join(home, "sessions"), { recursive: true });
  mkdirSync(join(home, "sidecar", "artifacts"), { recursive: true });
  writeFileSync(join(home, "sidecar", "agents.jsonl"), FACES.map((one) => `${JSON.stringify(one)}\n`).join(""));
  writeFileSync(join(home, "resumes.log"), "");
  mkdirSync(join(home, "projects", "-board"), { recursive: true });
  writeFileSync(
    join(home, "projects", "-board", `${idOf(DESK)}.jsonl`),
    `${JSON.stringify({ type: "user", cwd: home, message: { role: "user", content: "hello" } })}\n`,
  );
  stamp("running");
  writeFileSync(join(home, "sessions", `${process.pid}.token.key`), "t");
  for (const [n, [key, name]] of Object.entries(ALIVE).entries()) {
    const entry = { pid: process.pid, sessionId: idOf(key), name, cwd: home, messagingSocketPath: await listen(key) };
    writeFileSync(join(home, "sessions", `${n}.json`), JSON.stringify({ ...entry, updatedAt: n }));
  }
  await refreshJobs();
  Spawns.record({ key: SL, by: DL });
});

after(() => {
  for (const server of servers) server.close();
  process.env = was;
});

test("the crew joins on its own, the offline one last, and a post with no @ notifies no one", async () => {
  const channel = Channels.read("board");
  assert.deepEqual(
    channel.members.map(({ key, role, presence }) => [key, role, presence]),
    [
      [DL, "DL", "online"],
      [SL, "SL", "online"],
      [REVIEW, "IC", "online"],
      [LANE, "IC", "online"],
      [DESK, "IC", "offline"],
    ],
  );
  assert.deepEqual(
    Object.fromEntries(channel.lines.map((line) => (line.kind === "join" ? [line.key, line.by] : [line.kind]))),
    { [DL]: undefined, [SL]: DL, [REVIEW]: undefined, [LANE]: undefined, [DESK]: undefined },
  );
  const faces = Faces.all();
  assert.deepEqual(
    channel.members.map(({ agent }) => agent),
    channel.members.map(({ key }) => faces.get(key)),
  );
  assert.equal(new Set(channel.members.map(({ agent }) => agent?.name)).size, 5);
  assert.equal(faces.has(EA), false);
  ChannelStore.append("board", { kind: "join", key: DL, title: "[Cela] DL plan", role: "DL" });
  ChannelStore.append("board", { kind: "offline", keys: [DESK] });
  assert.equal(Channels.read("board").lines.length, channel.lines.length);

  const posted = await Channels.post({ given: "board", author: asIc, text: "Desk rows are done." });
  assert.deepEqual(posted.reach, { notified: [], missed: [], repeated: [], asleep: [], outside: [] });
  assert.deepEqual(await Promise.all([DL, SL, NELL].map(got)), [[], [], []]);
});

const resumed = (): string[] =>
  readFileSync(join(home, "resumes.log"), "utf8")
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line).args.at(-1));

test("@name interrupts that member alone, and @all wakes every member online but the author and leaves an offline one asleep", async () => {
  const [ivo, juno] = [nameOf(SL), nameOf(LANE)];
  const one = await Channels.post({ given: "board", author: asIc, text: `@${ivo.toLowerCase()} take the row menu` });
  const [note] = await got(SL);
  assert.match(
    note ?? "",
    new RegExp(`^\\[\\[sidecar slug=board from=${LANE}\\]\\]\\n${juno} \`${LANE}\` \\(IC\\) in #board: @${ivo}`, "i"),
  );
  assert.match(note ?? "", new RegExp(`task board post "@${juno} <reply>" --thread ${one.id}`));
  assert.deepEqual(await got(DL), []);

  const started = { pid: process.pid, sessionId: idOf(REVIEW), cwd: home, messagingSocketPath: process.env.WAKE_SOCKET };
  setTimeout(() => writeFileSync(join(home, "sessions", `${process.pid}.json`), JSON.stringify(started)), 100);
  const all = await Channels.post({ given: "board", author: asIc, text: "@all scope freeze" });
  assert.deepEqual([all.reach.all, all.reach.notified.sort(), all.reach.missed], [true, [DL, SL, REVIEW], []]);
  assert.match((await got(REVIEW))[0] ?? "", /@all scope freeze/);
  assert.deepEqual(resumed(), []);
  assert.equal(
    Events.read(0).events.some((event) => event.topic === "relay.sent"),
    false,
  );
});

test("an @name wakes an offline member and delivers the note, and a wake that fails still reports the miss", async () => {
  const reviewSocket = process.env.WAKE_SOCKET;
  process.env.WAKE_FAILS = "1";
  const stuck = await Channels.post({ given: "board", author: asIc, text: `@${DESK} are you there?` });
  assert.deepEqual([stuck.reach.notified, stuck.reach.missed], [[], [DESK]]);
  delete process.env.WAKE_FAILS;

  process.env.WAKE_SOCKET = await listen(DESK);
  const woken = await Channels.post({ given: "board", author: asIc, text: `@${nameOf(DESK)} are you there now?` });
  assert.deepEqual([woken.reach.notified, woken.reach.missed], [[DESK], []]);
  assert.match((await got(DESK))[0] ?? "", /are you there now\?/);
  assert.deepEqual(resumed(), [DESK]);
  assert.deepEqual([stuck.reach.asleep, woken.reach.asleep], [[DESK], [DESK]]);
  assert.deepEqual(Channels.read("board").lines.at(-1)?.kind, "online");
  process.env.WAKE_SOCKET = reviewSocket;
});

test("@boss raises it to the user until they answer in its thread, and their answer reaches the author", async () => {
  const since = Events.end();
  const ask = await Channels.post({ given: "board", author: asIc, text: "@boss fold done tasks or show them?" });
  assert.deepEqual(Channels.read("board").raised, [ask.id]);
  assert.deepEqual(
    Events.read(since).events.flatMap((event) => (event.topic === "channel.raised" ? [event.data.post] : [])),
    [ask.id],
  );
  await Channels.post({ given: "board", author: { by: SL, who: "SL" }, text: "+1, either works", thread: ask.id });
  assert.deepEqual(Channels.read("board").raised, [ask.id]);

  const answer = await Channels.post({
    given: "board",
    author: asYou,
    text: "Fold them like the tree",
    thread: ask.id,
  });
  assert.deepEqual(answer.reach.notified, [LANE]);
  assert.match((await got(LANE))[0] ?? "", /The user answered your @boss in #board: Fold them like the tree/);
  const channel = Channels.read("board");
  assert.deepEqual([channel.raised, channel.threads[ask.id]?.length], [[], 2]);
});

test("a reply sent to the channel too reaches whom the same reply in its thread alone reaches, once, and reads in both", async () => {
  const ivo = nameOf(SL);
  const root = await Channels.post({ given: "board", author: asIc, text: "row menu order is in" });
  await got(SL);
  const quiet = await Channels.post({ given: "board", author: asIc, text: `@${ivo} check it`, thread: root.id });
  const quietHeard = await got(SL);
  const loud = await Channels.post({
    given: "board",
    author: asIc,
    text: `@${ivo} check it again`,
    thread: root.id,
    broadcast: true,
  });
  const loudHeard = await got(SL);
  assert.deepEqual([loud.reach, loudHeard.length, loud.broadcast], [quiet.reach, quietHeard.length, true]);
  assert.deepEqual([loud.reach.notified, loudHeard.length], [[SL], 1]);
  const channel = Channels.read("board");
  assert.deepEqual(
    channel.lines.flatMap((one) => (one.kind === "post" && one.thread === root.id ? [one.id] : [])),
    [loud.id],
  );
  assert.deepEqual(
    channel.threads[root.id]?.map((one) => one.id),
    [quiet.id, loud.id],
  );
  await assert.rejects(
    Channels.post({ given: "board", author: asIc, text: "everyone look", broadcast: true }),
    /only from its thread/,
  );
});

test("an agent can @ only members, and the user's @ of an outsider gives it one read and its thread alone", async () => {
  await assert.rejects(
    Channels.post({ given: "board", author: asIc, text: `@${NELL} same menu order?` }),
    /not in #board, and an agent can @ only the channel's members/,
  );
  await assert.rejects(Channels.post({ given: "board", author: asYou, text: "@ffff0000 hello" }), /no conversation/);
  const asked = await Channels.post({ given: "board", author: asYou, text: `@${NELL} does acme-ui take this order?` });
  assert.match(
    (await got(NELL))[0] ?? "",
    new RegExp(`one read of the channel up to this message: .*--upto ${asked.id}`),
  );

  const nell = { by: NELL, who: "IC" as const };
  assert.throws(() => Channels.take({ given: "board", reader: nell }), /not in #board/);
  const read = Channels.take({ given: "board", reader: nell, upto: asked.id });
  assert.equal(read.lines.at(-1)?.id, asked.id);
  assert.throws(() => Channels.take({ given: "board", reader: nell, upto: asked.id }), /spent your one read/);
  await assert.rejects(Channels.post({ given: "board", author: nell, text: "yes" }), /not in #board/);
  const reply = await Channels.post({ given: "board", author: nell, text: "yes, the same", thread: asked.id });
  assert.equal(reply.thread, asked.id);

  const assistant = await Channels.post({ given: "board", author: { by: EA, who: "EA" }, text: `@${NELL} thanks` });
  assert.deepEqual(assistant.reach.outside, [{ key: NELL }]);

  const root = await Channels.post({ given: "board", author: asIc, text: "menu order is in" });
  const inReply = await Channels.post({ given: "board", author: asYou, text: `@${NELL} look at this`, thread: root.id });
  assert.deepEqual(inReply.reach.outside, [{ key: NELL }]);
  const answer = await Channels.post({ given: "board", author: nell, text: "looks right", thread: root.id });
  assert.equal(answer.thread, root.id);
  await assert.rejects(Channels.post({ given: "board", author: nell, text: "one more" }), /not in #board/);
  const other = await Channels.post({ given: "board", author: asIc, text: "another post" });
  await assert.rejects(
    Channels.post({ given: "board", author: nell, text: "here too", thread: other.id }),
    /not in #board/,
  );
});

test("a guest gets what a member gets and keeps its own workstream, and only an uninvite takes it out", async () => {
  const nell = { by: NELL, who: "IC" as const };
  const asDl = { by: DL, who: "DL" as const };
  await assert.rejects(Channels.invite({ given: "board", key: NELL, author: asIc }), /only the user, the Assistant or/);
  assert.deepEqual(await Channels.invite({ given: "board", key: NELL, author: asDl }), { key: NELL, name: "Desk" });
  await assert.rejects(Channels.invite({ given: "board", key: NELL, author: asYou }), /Desk is already in #board/);
  const guest = Channels.read("board").members.find((one) => one.key === NELL);
  assert.deepEqual([guest?.guest, guest?.title], [true, "[Acme] IC rebase acme-ui"]);

  const asked = await Channels.post({ given: "board", author: asIc, text: `@${NELL} same menu order?` });
  assert.deepEqual(asked.reach.notified, [NELL]);
  await Channels.post({ given: "board", author: nell, text: "yes, the same" });
  await Promise.all([NELL, DL, SL, REVIEW].map(got));

  await assert.rejects(Channels.uninvite({ given: "board", key: LANE, author: asYou }), /a member by its title/);
  await Channels.uninvite({ given: "board", key: NELL, author: asYou });
  const lines = Channels.read("board").lines.filter((one) => one.kind === "invite" || one.kind === "uninvite");
  assert.deepEqual(
    lines.map((one) => [one.kind, one.by]),
    [
      ["invite", DL],
      ["uninvite", "YOU"],
    ],
  );
  await assert.rejects(Channels.post({ given: "board", author: asIc, text: `@${NELL} again?` }), /not in #board/);
});

test("a mention in backticks or before a slash is only the word, @ALL reaches in any case, and an @ that matches no one is refused", async () => {
  const quoted = await Channels.post({ given: "board", author: asIc, text: "write `@boss` or\n```\n@all\n```\nto raise it" });
  assert.deepEqual([quoted.reach.boss, quoted.reach.all, quoted.reach.notified], [undefined, undefined, []]);
  assert.deepEqual(Channels.read("board").raised, []);
  const scoped = await Channels.post({ given: "board", author: asIc, text: "bump @cela/design and @cela/mode to 1.2" });
  assert.deepEqual(scoped.reach, { notified: [], missed: [], repeated: [], asleep: [], outside: [] });
  const loud = await Channels.post({ given: "board", author: asIc, text: "@ALL standup at ten" });
  assert.equal(loud.reach.all, true);
  await assert.rejects(
    Channels.post({ given: "board", author: asIc, text: "@nobody take the menu" }),
    /@nobody matches no one in #board .*a mention you mean as a word goes in backticks/,
  );
  await Promise.all([DL, SL, REVIEW].map(got));
});

test("a name two agents outside the channel share is refused, naming both with their keys", async () => {
  await assert.rejects(
    Channels.post({ given: "board", author: asYou, text: "@twin which plan is yours?" }),
    new RegExp(`@twin names Twin \`${RULES}\` in meta and Twin \`${TRIP}\` in Trips, outside #board, so @ the key`),
  );
  const keyed = await Channels.post({ given: "board", author: asYou, text: `@${TRIP} which plan is yours?` });
  assert.deepEqual(keyed.reach.notified, [TRIP]);
  await got(TRIP);
});

test("two agents in one project never share a name, and a drawn pair reads back the same after a reload", () => {
  const keys = Array.from({ length: 220 }, (_, i) => `ee${String(i).padStart(6, "0")}`);
  const drawn = keys.map((key) => Faces.draw({ key, project: "Cela" }));
  const cela = [...Faces.all()].filter(([key]) => key.startsWith("ee") || [DL, SL, LANE, DESK].includes(key));
  assert.equal(new Set(cela.map(([, face]) => face.name.toLowerCase())).size, cela.length);
  assert.ok(drawn.every(({ icon }) => Number.isInteger(icon) && icon >= 0 && icon < 64));
  assert.deepEqual(
    keys.map((key) => Faces.all().get(key)),
    drawn,
  );
  assert.deepEqual(Faces.draw({ key: keys[0] ?? "", project: "Acme" }), drawn[0]);
});

test("a relay between two members folds in once as a DM, a relay with an outsider never does, and both survive the log", async () => {
  await deliver({ key: SL, text: "row menu is yours after Reveal", from: DL });
  await deliver({ key: NELL, text: "same order in acme-ui?", from: DL });
  const dms = (): unknown =>
    Channels.read("board").dms.map(({ pair, messages }) => [pair, messages.map(({ text }) => text)]);
  assert.deepEqual(dms(), [[[DL, SL], ["row menu is yours after Reveal"]]]);
  assert.deepEqual(dms(), [[[DL, SL], ["row menu is yours after Reveal"]]]);
  writeFileSync(Events.logFile(), "");
  assert.deepEqual(dms(), [[[DL, SL], ["row menu is yours after Reveal"]]]);
});

const asDl = { by: DL, who: "DL" as const };
const asSl = { by: SL, who: "SL" as const };
const reactionsOf = (id: string): unknown =>
  Channels.read("board").lines.flatMap((one) => (one.kind === "post" && one.id === id ? [one.reactions] : []));

test("a reaction is a stored line that folds onto its post, a repeat writes nothing, and --remove takes it back", async () => {
  const said = await Channels.post({ given: "board", author: asIc, text: "row menu order is final" });
  const lines = (): number => ChannelStore.read("board").filter((one) => one.kind === "react" || one.kind === "unreact").length;
  const [first, repeat, byCode] = [
    await Channels.react({ given: "board", author: asSl, post: said.id, emoji: "👀" }),
    await Channels.react({ given: "board", author: asSl, post: said.id, emoji: "👀" }),
    await Channels.react({ given: "board", author: asYou, post: said.id, emoji: ":eyes:" }),
  ];
  assert.deepEqual([first.changed, repeat.changed, byCode.changed, lines()], [true, false, true, 2]);
  assert.deepEqual(reactionsOf(said.id), [[{ emoji: "👀", code: "eyes", by: [SL, "YOU"] }]]);
  assert.deepEqual(
    Channels.read("board").lines.map((one) => one.kind).filter((kind) => kind === "react" || kind === "unreact"),
    [],
  );

  const gone = await Channels.react({ given: "board", author: asSl, post: said.id, emoji: "👀", remove: true });
  const again = await Channels.react({ given: "board", author: asSl, post: said.id, emoji: "👀", remove: true });
  assert.deepEqual([gone.changed, again.changed, lines()], [true, false, 3]);
  assert.deepEqual(reactionsOf(said.id), [[{ emoji: "👀", code: "eyes", by: ["YOU"] }]]);
  await Channels.react({ given: "board", author: asYou, post: said.id, emoji: "👀", remove: true });
  assert.deepEqual(reactionsOf(said.id), [undefined]);

  await assert.rejects(Channels.react({ given: "board", author: asSl, post: said.id, emoji: ":nope:" }), /no emoji :nope:/);
  await assert.rejects(Channels.react({ given: "board", author: asSl, post: said.id, emoji: "ok" }), /not an emoji/);
  await assert.rejects(Channels.react({ given: "board", author: asSl, post: "ffffffff", emoji: "👀" }), /no post ffffffff/);
  await assert.rejects(
    Channels.react({ given: "board", author: { by: NELL, who: "IC" }, post: said.id, emoji: "👀" }),
    /not in #board/,
  );
});

test("a reaction on a post that does not mention the user notifies no one, and shows once at the author's next read", async () => {
  await got(LANE);
  const said = await Channels.post({ given: "board", author: asIc, text: "lane rows are ready for review" });
  await Channels.react({ given: "board", author: asYou, post: said.id, emoji: "👍" });
  await Channels.react({ given: "board", author: asYou, post: said.id, emoji: "👀" });
  await Channels.react({ given: "board", author: asSl, post: said.id, emoji: "🔥" });
  await sleep(PAUSE_MS);
  assert.deepEqual(await got(LANE), []);
  const next = Channels.take({ given: "board", reader: asIc, fresh: true });
  assert.deepEqual(next.reactions.map((one) => one.emoji), ["👍", "👀"]);
  assert.deepEqual(Channels.take({ given: "board", reader: asIc, fresh: true }).reactions, []);
});

test("any reaction from the user clears a waiting raise at once, and one note follows after the debounce with what stands then", async () => {
  const raise = async (text: string): Promise<string> => {
    const one = await Channels.post({ given: "board", author: asIc, text });
    await got(LANE);
    return one.id;
  };
  const raised = (): string[] => Channels.read("board").raised;
  const react = (post: string, emoji: string, remove = false) =>
    Channels.react({ given: "board", author: asYou, post, emoji, remove });

  const party = await raise("@boss ship the row menu today?");
  await react(party, "🎉");
  await Channels.react({ given: "board", author: asSl, post: party, emoji: "✅" });
  assert.deepEqual([raised(), await got(LANE)], [[], []]);
  assert.equal(NoticeFeeds.feed().raises.some((one) => one.post === party), false);
  await sleep(PAUSE_MS);
  const [note = "", ...extra] = await got(LANE);
  assert.match(note, /The user answered your @boss in #board: 🎉 on your post/);
  assert.match(note, /ship the row menu today\?/);
  assert.deepEqual(extra, []);
  await react(party, "✅");
  await react(party, "🎉", true);
  await react(party, "✅", true);
  await sleep(PAUSE_MS);
  assert.deepEqual([raised(), await got(LANE)], [[], []]);
  assert.deepEqual(Channels.take({ given: "board", reader: asIc, fresh: true }).reactions, []);

  const swap = await raise("@boss fold the done tasks?");
  await react(swap, "✅");
  await react(swap, "❌");
  await react(swap, "✅", true);
  await sleep(PAUSE_MS);
  const [no = "", ...quiet] = await got(LANE);
  assert.match(no, /❌ no, on your post/);
  assert.doesNotMatch(no, /✅/);
  assert.deepEqual(quiet, []);

  const oops = await raise("@boss ship the keys today?");
  await react(oops, "👍");
  assert.deepEqual(raised(), []);
  await react(oops, "👍", true);
  assert.deepEqual(raised(), [oops]);
  await sleep(PAUSE_MS);
  assert.deepEqual(await got(LANE), []);
  await react(oops, "👍");
  await sleep(PAUSE_MS);
  assert.match((await got(LANE))[0] ?? "", /👍 yes, on your post/);
  await react(oops, "👍", true);
  await react(oops, "👍");
  await react(oops, "👍", true);
  await sleep(PAUSE_MS);
  assert.deepEqual([raised(), await got(LANE)], [[], []]);

  const seen = await raise("@boss is the desk menu final?");
  await react(seen, "👀");
  assert.deepEqual(raised(), []);
  await sleep(PAUSE_MS);
  assert.match((await got(LANE))[0] ?? "", /The user answered your @boss in #board: 👀 on your post/);

  const read = await raise("@boss and the menu order?");
  await react(read, "👎");
  assert.deepEqual(Channels.take({ given: "board", reader: asIc, fresh: true }).reactions.map((one) => one.emoji), ["👎"]);
  await sleep(PAUSE_MS);
  assert.deepEqual(await got(LANE), []);

  const stored = await raise("@boss and the menu keys?");
  ChannelStore.append("board", { kind: "react", post: stored, by: "YOU", emoji: "👍" });
  assert.deepEqual(raised(), []);
  assert.deepEqual(
    Channels.take({ given: "board", reader: asIc, fresh: true }).reactions.map((one) => [one.post, one.emoji]),
    [[stored, "👍"]],
  );

  const replied = await raise("@boss and the keys today?");
  await Channels.post({ given: "board", author: asYou, text: "yes, with the keys", thread: replied });
  await got(LANE);
  await react(replied, "✅");
  await sleep(PAUSE_MS);
  assert.deepEqual(await got(LANE), []);
  assert.deepEqual(Channels.take({ given: "board", reader: asIc, fresh: true }).reactions, []);
});

test("a second agent that takes a post with 🙋 is told who took it first", async () => {
  const said = await Channels.post({ given: "board", author: asIc, text: "who takes the empty state?" });
  const [dl, sl, again] = [
    await Channels.react({ given: "board", author: asDl, post: said.id, emoji: ":raising_hand:" }),
    await Channels.react({ given: "board", author: asSl, post: said.id, emoji: "🙋" }),
    await Channels.react({ given: "board", author: asDl, post: said.id, emoji: "🙋" }),
  ];
  assert.deepEqual([dl.first, sl.first, again.first], [undefined, DL, undefined]);
  assert.deepEqual(reactionsOf(said.id), [[{ emoji: "🙋", code: "raising_hand", by: [DL, SL] }]]);
});

test("a reaction leaves an offline author offline and shows at its next read, while a yes or no on its raise wakes it", async () => {
  rmSync(join(home, "sessions", `${process.pid}.json`));
  await refreshJobs();
  const presence = (): string | undefined => Channels.read("board").members.find((one) => one.key === DESK)?.presence;
  const asDesk = { by: DESK, who: "IC" as const };
  const before = resumed();
  assert.equal(presence(), "offline");

  const said = await Channels.post({ given: "board", author: asDesk, text: "desk rows are drawn" });
  await Channels.react({ given: "board", author: asYou, post: said.id, emoji: "👀" });
  await sleep(PAUSE_MS);
  assert.deepEqual([resumed(), presence()], [before, "offline"]);
  assert.deepEqual(Channels.take({ given: "board", reader: asDesk, fresh: true }).reactions.map((one) => one.emoji), ["👀"]);
  assert.deepEqual(Channels.take({ given: "board", reader: asDesk, fresh: true }).reactions, []);

  const ask = await Channels.post({ given: "board", author: asDesk, text: "@boss ship the desk rows?" });
  const reviewSocket = process.env.WAKE_SOCKET;
  process.env.WAKE_SOCKET = join(home, `${DESK}.sock`);
  await Channels.react({ given: "board", author: asYou, post: ask.id, emoji: "👍" });
  assert.deepEqual(resumed(), before);
  await until(() => resumed().length > before.length);
  assert.deepEqual(resumed(), [...before, DESK]);
  await until(() => !!heard.get(DESK)?.some((raw) => raw.includes("The user answered your @boss")));
  assert.match((await got(DESK)).at(-1) ?? "", /The user answered your @boss in #board: 👍 yes/);
  process.env.WAKE_SOCKET = reviewSocket;
});

test("a cleared member keeps its place, posts and name under its new key with one line, its old key still reaches it, and Undo leaves no trace", async () => {
  const CLEARED = "dd0000aa";
  const juno = nameOf(LANE);
  const said = await Channels.post({ given: "board", author: asIc, text: "lane rows are in" });
  await Channels.react({ given: "board", author: asIc, post: said.id, emoji: "🚀" });
  const before = Channels.read("board").lines.length;
  const registry = join(home, "sessions", "2.json");
  const move = (from: string, to: string, kind: "clear" | "unclear"): void => {
    writeFileSync(registry, JSON.stringify({ ...JSON.parse(readFileSync(registry, "utf8")), sessionId: idOf(to) }));
    Faces.carry({ from, to });
    Channels.moved({ from, to, kind });
    Moves.record({ from, to });
  };
  const seen = (): unknown => {
    const channel = Channels.read("board");
    return {
      members: channel.members.map(({ key, agent }) => [key, agent?.name]).filter(([key]) => [LANE, CLEARED].includes(key ?? "")),
      by: channel.lines.find((one) => one.id === said.id && one.kind === "post")?.by,
      rocket: reactionsOf(said.id),
      added: channel.lines.slice(before).map((one) => (one.kind === "post" ? one.reach.notified : one)),
    };
  };

  move(LANE, CLEARED, "clear");
  const clear = Channels.read("board").lines.at(-1);
  assert.deepEqual(seen(), {
    members: [[CLEARED, juno]],
    by: CLEARED,
    rocket: [[{ emoji: "🚀", code: "rocket", by: [CLEARED] }]],
    added: [{ kind: "clear", id: clear?.id, at: clear?.at, key: CLEARED, by: "YOU" }],
  });
  await Channels.post({ given: "board", author: asYou, text: `@${LANE} are you back?` });
  assert.match((await got(LANE))[0] ?? "", /are you back\?/);

  move(CLEARED, LANE, "unclear");
  assert.deepEqual(seen(), {
    members: [[LANE, juno]],
    by: LANE,
    rocket: [[{ emoji: "🚀", code: "rocket", by: [LANE] }]],
    added: [[LANE]],
  });
});

test("a removed member leaves the list with one removed line, keeps its face, and its name is refused over a namesake elsewhere", async () => {
  const desk = nameOf(DESK);
  const before = Channels.read("board").lines.length;
  const kept = JSON.parse(process.env.WAKE_AGENTS ?? "[]").filter(
    (one: { id: string }) => one.id !== DESK && one.id !== REVIEW,
  );
  process.env.WAKE_AGENTS = JSON.stringify(kept);
  rmSync(join(home, "sessions", `${process.pid}.json`));
  await refreshJobs();
  const channel = Channels.read("board");
  assert.equal(
    channel.members.some(({ key }) => key === DESK || key === REVIEW),
    false,
  );
  assert.deepEqual(
    channel.lines.slice(before).map((one) => (one.kind === "removed" ? [one.kind, one.keys.sort()] : [one.kind])),
    [["removed", [DESK, REVIEW]]],
  );
  assert.equal(Channels.read("board").lines.length, before + 1);
  assert.deepEqual(
    channel.removed.find(({ key }) => key === DESK),
    { key: DESK, role: "IC", title: "[Cela] IC board desk", agent: Faces.all().get(DESK) },
  );
  await assert.rejects(
    Channels.post({ given: "board", author: asYou, text: `@${desk} still there?` }),
    new RegExp(`@${desk} was removed, so an @ cannot reach it`),
  );
  await assert.rejects(Channels.post({ given: "board", author: asIc, text: `@${DESK} still there?` }), /was removed/);
});

test("an archived channel is read only, and it says who archived it", async () => {
  TaskLane.state({ given: "board", caller: { who: "YOU" }, state: "archived" });
  await assert.rejects(Channels.post({ given: "board", author: asYou, text: "one more thing" }), /archived/);
  const last = Channels.read("board").lines.findLast((one) => one.kind === "post");
  await assert.rejects(Channels.react({ given: "board", author: asYou, post: last?.id ?? "", emoji: "👀" }), /read only/);
  const channel = Channels.read("board");
  assert.deepEqual(
    [channel.archived, channel.lines.at(-1)],
    [true, { kind: "archive", id: channel.lines.at(-1)?.id, at: channel.lines.at(-1)?.at, by: "YOU" }],
  );
});
