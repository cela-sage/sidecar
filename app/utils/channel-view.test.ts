import assert from "node:assert/strict";
import { test } from "node:test";
import type { Channel, ChannelMember, ChannelPost } from "../../shared/types/channel.ts";
import type { LiveSession } from "../../shared/types/session.ts";
import type { Role } from "../../shared/types/task.ts";
import { AttachedFiles } from "../../shared/utils/attached-files.ts";
import { ChannelCast } from "./channel-cast.ts";
import { ChannelPicker } from "./channel-picker.ts";
import { ChannelView, type ChannelItem, type PostItem } from "./channel-view.ts";

const at = (minute: number): string => `2026-10-31T10:${String(minute).padStart(2, "0")}:00.000Z`;

const member = (key: string, name: string, role: Role, presence: "online" | "offline" = "online"): ChannelMember => ({
  key,
  role,
  title: `[Cela] ${role} board-labels ${name.toLowerCase()} rows`,
  presence,
  agent: { name, icon: 3 },
  joined: at(0),
});

const post = (id: string, by: string, text: string, more: Partial<ChannelPost> = {}): ChannelPost => ({
  kind: "post",
  id,
  at: at(Number(id.replace(/\D/g, "")) || 1),
  by,
  text,
  reach: { notified: [], missed: [], repeated: [], asleep: [], outside: [] },
  ...more,
});

const channelOf = (more: Partial<Channel> = {}): Channel => ({
  slug: "board-labels",
  title: "Board labels",
  archived: false,
  raised: [],
  members: [
    member("aaaaaaa1", "Ivo", "SL"),
    member("aaaaaaa2", "Juno", "IC"),
    member("aaaaaaa3", "Pip", "IC"),
    member("aaaaaaa4", "Tess", "IC", "offline"),
  ],
  removed: [],
  lines: [],
  threads: {},
  dms: [],
  ...more,
});

const outsider = (key: string, name: string, token: string): LiveSession => ({
  id: key,
  key,
  name: `[${token}] IC rebase-ui ${name.toLowerCase()} work`,
  cwd: "/tmp",
  presence: "online",
  artifacts: [],
  agent: { name, icon: 9 },
});

const posts = (items: ChannelItem[]): PostItem[] => items.flatMap((one) => (one.kind === "post" ? [one] : []));

test("a finished report is the agent's last report only until it posts again, in the channel or a thread", () => {
  const report = post("p2", "aaaaaaa3", "all done", { finished: true });
  const lines = (...rest: ChannelPost[]): Channel =>
    channelOf({ lines: [post("p1", "aaaaaaa3", "working"), report, ...rest] });
  const flags = (channel: Channel): [boolean, boolean][] =>
    posts(ChannelView.streamOf(channel, ChannelCast.castOf(channel, [])))
      .filter((one) => one.id === "p2")
      .map((one) => [one.isFinished, one.isLastReport]);
  assert.deepEqual(flags(lines()), [[true, true]]);
  assert.deepEqual(flags(lines(post("p3", "aaaaaaa2", "someone else"))), [[true, true]]);
  assert.deepEqual(flags(lines(post("p4", "aaaaaaa3", "one more thing"))), [[true, false]]);
  const threaded = channelOf({
    lines: [post("p1", "aaaaaaa3", "working"), report],
    threads: { p1: [post("p5", "aaaaaaa3", "also", { thread: "p1" })] },
  });
  assert.deepEqual(flags(threaded), [[true, false]]);
});

test("the topic is the workstream's description, and its title alone without one", () => {
  assert.equal(
    ChannelView.topicOf({ title: "AI Platform", description: "The bets for the quarter" }),
    "The bets for the quarter",
  );
  assert.equal(ChannelView.topicOf({ title: "AI Platform" }), "AI Platform");
});

test("the chip says temporary on a temporary workstream alone, and a permanent one has none", () => {
  const on = { project: "cela", state: "running" } as const;
  assert.equal(ChannelView.chipOf({ task: on, isArchived: false }), "Temporary");
  assert.equal(ChannelView.chipOf({ task: { ...on, kind: "permanent" }, isArchived: false }), undefined);
  assert.equal(ChannelView.chipOf({ task: { state: "unassigned" }, isArchived: false }), "Backlog");
  assert.equal(ChannelView.chipOf({ task: on, isArchived: true }), "Archived");
});

test("a raise waits on you until you answer in its thread, and an archived channel waits on nobody", () => {
  const raise = post("p2", "aaaaaaa2", "@boss fold done tasks or show them?", {
    reach: { boss: true, notified: [], missed: [], repeated: [], asleep: [], outside: [] },
  });
  const join = { kind: "join" as const, id: "j1", at: at(1), key: "aaaaaaa1", by: "YOU" };
  const waiting = channelOf({ lines: [join, raise], raised: ["p2"] });
  const cast = ChannelCast.castOf(waiting, []);
  const stream = ChannelView.streamOf(waiting, cast, { now: new Date(at(9)) });
  assert.deepEqual(
    stream.map((one) => (one.kind === "system" ? `${one.text} ${one.meta}` : one.kind)),
    ["Ivo joined · spawned by you", "post"],
  );
  assert.equal(posts(stream)[0]?.raise, "waiting");

  const reply = post("p3", "YOU", "fold them", {
    reach: { notified: ["aaaaaaa2"], missed: [], repeated: [], asleep: [], outside: [] },
  });
  const answered = channelOf({ lines: [{ ...raise, answered: reply.at }], threads: { p2: [reply] } });
  const pane = ChannelView.paneOf(answered, cast, "p2");
  assert.equal(posts(ChannelView.streamOf(answered, cast))[0]?.raise, "answered");
  assert.deepEqual(
    pane.map((one) => (one.kind === "post" ? `${one.speaker.name}:${one.reach ?? ""}` : `${one.kind}:${one.text}`)),
    ["Juno:", "divider:1 reply", "You:", "system:Juno picked it up"],
  );

  const archived = channelOf({ archived: true, lines: [raise] });
  assert.equal(posts(ChannelView.streamOf(archived, cast))[0]?.raise, "none");
  assert.equal(
    ChannelView.closedOf({ ...archived, lines: [{ kind: "archive", id: "a1", at: at(9), by: "aaaaaaa1" }] }, cast),
    "Ivo archived Board labels, so its channel is read only. Restore brings it back with its history.",
  );
});

test("the stream marks what is new since you last looked, never your own posts, sums a thread up and shows a reply sent to it", () => {
  const first = post("p1", "aaaaaaa3", "**row menu** order is [in](https://x.y) `now`");
  const loud = post("p7", "aaaaaaa1", "merging it now", { thread: "p1", broadcast: true });
  const channel = channelOf({
    lines: [first, post("p4", "YOU", "thanks"), post("p6", "aaaaaaa2", "lane reuses the rows"), loud],
    threads: { p1: [post("p2", "YOU", "ok"), post("p3", "aaaaaaa1", "checked"), post("p5", "YOU", "merge it"), loud] },
  });
  const stream = ChannelView.streamOf(channel, ChannelCast.castOf(channel, []), { since: at(3) });
  assert.deepEqual(
    stream.map((one) => one.kind),
    ["post", "post", "divider", "post", "post"],
  );
  const thread = posts(stream)[0]?.thread;
  assert.deepEqual([thread?.count, thread?.last, thread?.who.map((one) => one.name)], [4, at(7), ["You", "Ivo"]]);
  assert.deepEqual(posts(stream).at(-1)?.replyTo, { id: "p1", text: "row menu order is in now" });
  assert.deepEqual([ChannelView.rootOf(channel, "p3"), ChannelView.rootOf(channel, "p7")], ["p1", "p1"]);
  assert.equal(ChannelView.rootOf(channel, "p9"), undefined);
  assert.equal(ChannelView.latestOf(channel), at(7));
});

test("a system line shows on its own day alone, a post stays, and New moves to the next line shown", () => {
  const yesterday = (minute: number): string => `2026-10-30T10:0${minute}:00.000Z`;
  const channel = channelOf({
    lines: [
      { kind: "offline", id: "k1", at: yesterday(0), keys: ["aaaaaaa4"] },
      post("p1", "aaaaaaa2", "old", { at: yesterday(1) }),
      { kind: "online", id: "k2", at: yesterday(3), keys: ["aaaaaaa4"] },
      post("p2", "aaaaaaa2", "new"),
      { kind: "offline", id: "k3", at: at(3), keys: ["aaaaaaa4"] },
    ],
  });
  const stream = ChannelView.streamOf(channel, ChannelCast.castOf(channel, []), {
    since: yesterday(2),
    now: new Date(at(9)),
  });
  assert.deepEqual(
    stream.map((one) => one.id),
    ["p1", "new:p2", "p2", "k3"],
  );
});

test("a saved image leaves a post's text for a picture, and a reply to a picture alone names its file", () => {
  const shot = AttachedFiles.line("/Users/me/.claude/sidecar/uploads/door/shot.png");
  const chart = AttachedFiles.line("/tmp/chart.png");
  const alone = post("p1", "YOU", shot);
  const said = post("p2", "YOU", `@juno see this\n\n${shot}\n${chart}`);
  const loud = post("p3", "aaaaaaa2", "seen", { thread: "p1", broadcast: true });
  const channel = channelOf({ lines: [alone, said, loud], threads: { p1: [loud] } });
  const [first, second, third] = posts(ChannelView.streamOf(channel, ChannelCast.castOf(channel, [])));
  assert.deepEqual(first?.pictures, ["/Users/me/.claude/sidecar/uploads/door/shot.png"]);
  assert.equal(first?.text, "");
  assert.deepEqual([second?.text, second?.pictures.length], [`@juno see this\n\n${chart}`, 1]);
  assert.deepEqual(third?.replyTo, { id: "p1", text: "shot.png" });
});

test("an agent's attached svg and page draw in its post, since its conversation serves them, and the user's stay lines", () => {
  const drawn = ["/tmp/chart.svg", "/tmp/report.html"].map(AttachedFiles.line).join("\n");
  const channel = channelOf({
    lines: [post("p1", "aaaaaaa2", `see\n\n${drawn}`), post("p2", "YOU", `see\n\n${drawn}`)],
  });
  const [agent, you] = posts(ChannelView.streamOf(channel, ChannelCast.castOf(channel, [])));
  assert.deepEqual([agent?.text, agent?.pictures, agent?.pages], ["see", ["/tmp/chart.svg"], ["/tmp/report.html"]]);
  assert.deepEqual([you?.text, you?.pictures, you?.pages], [`see\n\n${drawn}`, [], []]);
});

test("a mention reads as who it reaches: a member by name, an outside agent by key, @all and @boss by tone, no one by nothing", () => {
  const cast = ChannelCast.castOf(channelOf(), [outsider("bbbbbbb1", "Nell", "Acme")]);
  assert.deepEqual(
    ["juno", "bbbbbbb1", "all", "boss", "nobody"].map((word) => {
      const mark = ChannelCast.markOf(word, cast);
      return [word, mark?.tone ?? "", mark?.label ?? ""];
    }),
    [
      ["juno", "agent", ""],
      ["bbbbbbb1", "out", "@Nell"],
      ["all", "all", ""],
      ["boss", "boss", ""],
      ["nobody", "", ""],
    ],
  );
});

test("a DM's preview in the list reads as plain words", () => {
  const channel = channelOf({
    dms: [
      {
        pair: ["aaaaaaa1", "aaaaaaa2"],
        messages: [{ at: at(1), from: "aaaaaaa1", to: "aaaaaaa2", text: "**ship** `it`" }],
      },
    ],
  });
  assert.equal(ChannelView.dmsOf(channel, ChannelCast.castOf(channel, []))[0]?.last, "ship it");
});

test("a command aims at the first agent it @names, member or outside, and keeps the rest of its words", () => {
  const cast = ChannelCast.castOf(channelOf(), [outsider("bbbbbbb1", "Nell", "Acme")]);
  assert.deepEqual(ChannelCast.aimOf("@Juno focus on the tests", cast), {
    key: "aaaaaaa2",
    name: "Juno",
    rest: "focus on the tests",
    presence: "online",
  });
  assert.deepEqual(ChannelCast.aimOf("keep the diff @bbbbbbb1 small", cast), {
    key: "bbbbbbb1",
    name: "Nell",
    rest: "keep the diff small",
    presence: "online",
  });
  assert.deepEqual(ChannelCast.aimOf("@all @nobody `@Ivo`", cast), undefined);
  assert.equal(ChannelCast.aimOf("", cast), undefined);
});

test("a removed agent keeps its name and face on its posts, leaves the crew and the picker, and lines say offline", () => {
  const lou = { key: "aaaaaaa9", role: "DL" as const, title: "[Cela] DL plan", agent: { name: "Lou", icon: 22 } };
  const channel = channelOf({
    removed: [lou],
    lines: [
      post("p1", "aaaaaaa9", "Kickoff, @Juno"),
      { kind: "offline", id: "k1", at: at(2), keys: ["aaaaaaa4"], by: "YOU" },
      { kind: "online", id: "k2", at: at(3), keys: ["aaaaaaa4"] },
      { kind: "removed", id: "k3", at: at(4), keys: ["aaaaaaa9"] },
      { kind: "invite", id: "k4", at: at(5), key: "aaaaaaa4", by: "YOU" },
      { kind: "uninvite", id: "k5", at: at(6), key: "aaaaaaa4", by: "YOU" },
    ],
  });
  const cast = ChannelCast.castOf(channel, [outsider("bbbbbbb3", "Lou", "Acme")]);
  const stream = ChannelView.streamOf(channel, cast, { now: new Date(at(9)) });
  const [kickoff] = posts(stream);
  assert.deepEqual(
    [kickoff?.speaker.name, kickoff?.speaker.face, kickoff?.speaker.presence],
    ["Lou", lou.agent, "removed"],
  );
  assert.deepEqual(
    stream.flatMap((one) => (one.kind === "system" ? [`${one.text} ${one.meta}`.trim()] : [])),
    [
      "Tess went offline · taken offline by you",
      "Tess is back online",
      "Lou was removed · the posts stay, and an @ no longer reaches them",
      "Tess joined as a guest · invited by you, and it keeps its own workstream",
      "Tess left · uninvited by you, so an @ no longer reaches it",
    ],
  );
  assert.equal(
    ChannelView.crewOf(channel, cast).speakers.some((one) => one.key === lou.key),
    false,
  );
  assert.deepEqual(
    ChannelPicker.offer({ channel, cast, query: "lo", busy: new Set() }).map((one) => [one.section, one.handle]),
    [["out", "@bbbbbbb3"]],
  );
  assert.equal(ChannelCast.markOf("Lou", cast)?.speaker?.key, lou.key);
  assert.equal(ChannelPicker.reachOf("@Lou are you there?", cast), "Lou was removed");
});

test("the picker offers members by name with what they do, the offline ones last and marked as waking, then @all, then outside agents, keying a shared name", () => {
  const channel = channelOf({
    lines: [
      post("p1", "aaaaaaa2", "@boss which one?", {
        reach: { boss: true, notified: [], missed: [], repeated: [], asleep: [], outside: [] },
      }),
    ],
    raised: ["p1"],
  });
  const cast = ChannelCast.castOf(channel, [outsider("bbbbbbb1", "Nell", "Acme"), outsider("bbbbbbb2", "Pip", "Acme")]);
  const offer = ChannelPicker.offer({ channel, cast, query: "", busy: new Set(["aaaaaaa3"]) });
  assert.deepEqual(
    offer.map((one) => [one.section, one.handle, one.note]),
    [
      ["in", "@Ivo", "idle"],
      ["in", "@Juno", "waits on you"],
      ["in", "@Pip", "working"],
      ["in", "@Tess", "offline · wakes"],
      ["in", "@all", "notifies 3"],
      ["out", "@Nell", "one read"],
      ["out", "@bbbbbbb2", "one read"],
    ],
  );
  assert.equal(offer.at(-2)?.work, "nell work · Acme");
  assert.deepEqual(
    ChannelPicker.offer({ channel, cast, query: "ju", busy: new Set() }).map((one) => one.handle),
    ["@Juno"],
  );
  assert.equal(ChannelPicker.reachOf("plain words", cast), "no @ · notifies no one");
  assert.equal(ChannelPicker.reachOf("@Juno @Pip and @Nell", cast), "notifies Juno and Pip · Nell gets one read");
  assert.equal(ChannelPicker.reachOf("@all freeze", cast), "notifies everyone");
});

test("a post lists each emoji with its count, names who reacted, marks yours, and grays one every removed agent left", () => {
  const reacted = post("p1", "aaaaaaa2", "rows are in", {
    reactions: [
      { emoji: "👀", code: "eyes", by: ["aaaaaaa1", "YOU"] },
      { emoji: "✅", code: "white_check_mark", by: ["YOU"] },
      { emoji: "🔥", code: "fire", by: ["aaaaaaa3"] },
      { emoji: "🫩", by: ["bbbbbbb1"] },
    ],
  });
  const gone = {
    key: "bbbbbbb1",
    role: "IC" as const,
    title: "[Cela] IC board-labels gone rows",
    agent: { name: "Gone", icon: 5 },
  };
  const channel = channelOf({ lines: [reacted], removed: [gone] });
  const [item] = posts(ChannelView.streamOf(channel, ChannelCast.castOf(channel, [])));
  assert.deepEqual(item?.reactions, [
    { emoji: "👀", code: "eyes", count: 2, own: true, names: "Ivo and you", gone: false },
    { emoji: "✅", code: "white_check_mark", count: 1, own: true, names: "You", gone: false },
    { emoji: "🔥", code: "fire", count: 1, own: false, names: "Pip", gone: false },
    { emoji: "🫩", count: 1, own: false, names: "Gone", gone: true },
  ]);
  const bare = channelOf({ lines: [post("p2", "aaaaaaa2", "no reactions")] });
  assert.deepEqual(posts(ChannelView.streamOf(bare, ChannelCast.castOf(bare, [])))[0]?.reactions, []);
});
