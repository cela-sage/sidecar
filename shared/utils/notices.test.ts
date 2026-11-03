import assert from "node:assert/strict";
import { test } from "node:test";
import type { NoticeFeed } from "../types/notices.ts";
import type { LiveSession } from "../types/session.ts";
import { Notices } from "./notices.ts";

const session = (patch: Partial<LiveSession>): LiveSession => ({
  artifacts: [],
  cwd: "/tmp/work",
  id: "id",
  key: "aaaa0001",
  presence: "online",
  ...patch,
});

const feed: NoticeFeed = {
  raises: [
    {
      slug: "terminal",
      title: "Terminal",
      post: "p1",
      from: "aaaa0001",
      text: "@boss Should the tab close on exit?",
      at: "2026-11-02T10:00:00.000Z",
    },
  ],
  asks: [
    {
      slug: "palette",
      title: "Palette",
      thread: "t1",
      kind: "escalation",
      question: "Which red?",
      options: ["Crimson", "Rose"],
      from: "[Cela] IC palette tokens",
      at: "2026-11-02T12:00:00.000Z",
    },
    {
      slug: "palette",
      title: "Palette",
      thread: "t2",
      kind: "hire",
      question: "a tester",
      options: ["Approve", "Refuse"],
      at: "2026-11-02T09:00:00.000Z",
    },
  ],
  finished: [{ slug: "menu", title: "Menu", from: "[Cela] IC menu build", at: "2026-11-02T11:00:00.000Z" }],
  done: [],
  read: [],
  hidden: [],
  earlier: [],
};

const sessions = [
  session({ key: "aaaa0001", name: "[Cela] IC terminal shells", agent: { name: "Ivy", icon: 1 } }),
  session({ key: "aaaa0002", name: "[Cela] IC palette tokens", agent: { name: "Sol", icon: 2 } }),
  session({
    key: "aaaa0003",
    name: "[Cela] IC board lane",
    status: "waiting",
    needs: "approve Bash: touch /tmp/x",
    waitingSince: Date.parse("2026-11-02T13:00:00.000Z"),
    agent: { name: "Aya", icon: 3 },
  }),
  session({ key: "aaaa0004", name: "[Cela] DL plan", status: "waiting", presence: "offline" }),
  session({ key: "aaaa0005", name: "[meta] tidy rules", status: "idle" }),
];

const open = (over: Partial<NoticeFeed> = {}, busy = {}): ReturnType<typeof Notices.open> =>
  Notices.open({ feed: { ...feed, ...over }, sessions, busy });

test("a raise marked read leaves the bell, and a raise marked done leaves it too", () => {
  assert.ok(open().some((one) => one.id === "raise:p1"));
  assert.ok(!open({ read: ["raise:p1"] }).some((one) => one.id === "raise:p1"));
  assert.ok(!open({ done: ["raise:p1"] }).some((one) => one.id === "raise:p1"));
});

test("a raise id gives its post back, and any other id gives none", () => {
  assert.equal(Notices.postOf(Notices.raiseId("p1")), "p1");
  assert.equal(Notices.postOf("ask:alpha:t1"), undefined);
});

test("a raise reads in the bell as plain words, without its @boss or its markers", () => {
  const text = "@boss **Close** the tab on `exit`?\n\n- yes\n- no";
  const raise = { slug: "terminal", title: "Terminal", post: "p1", from: "aaaa0001", text, at: "2026-11-02T10:00:00.000Z" };
  const [row] = open({ raises: [raise] }).filter((one) => one.kind === "raise");
  assert.equal(row?.what, "Close the tab on exit? yes no");
});

test("it lists raises, asks, hires, finished workstreams and waiting prompts, newest first, each as who, where and what", () => {
  assert.deepEqual(
    open().map(({ kind, who, where, what }) => [kind, who, where, what]),
    [
      ["prompt", "Aya", "#board", "approve Bash: touch /tmp/x"],
      ["escalation", "Sol", "#palette", "Which red?"],
      ["finished", "IC menu build", "#menu", "Finished Menu, which waits on your mark"],
      ["raise", "Ivy", "#terminal", "Should the tab close on exit?"],
      ["hire", "An agent", "#palette", "Hire: a tester"],
    ],
  );
});

test("a row goes to its place: a raise to its notice, an ask or a finished one to its Document, a prompt to its conversation", () => {
  const targets = Object.fromEntries(open().map(({ kind, target }) => [kind, target.kind]));
  assert.deepEqual(targets, {
    raise: "raise",
    escalation: "document",
    hire: "document",
    finished: "document",
    prompt: "conversation",
  });
});

test("a question the bus holds counts as waiting, while an offline conversation or an idle one never does", () => {
  const keys = (busy = {}): string[] =>
    open({ raises: [], asks: [], finished: [] }, busy).map(({ target }) => (target.kind === "conversation" ? target.key : ""));
  assert.deepEqual(keys(), ["aaaa0003"]);
  assert.deepEqual(keys({ aaaa0005: { doing: true, asking: true } }).sort(), ["aaaa0003", "aaaa0005"]);
  assert.deepEqual(keys({ aaaa0004: { doing: true, asking: true } }), ["aaaa0003"]);
  assert.deepEqual(keys({ aaaa0005: { doing: true, asking: false } }), ["aaaa0003"]);
});

test("Done removes a row, and the next prompt of the same conversation shows again", () => {
  const prompt = open().find((row) => row.kind === "prompt");
  const raise = open().find((row) => row.kind === "raise");
  assert.ok(prompt && raise);
  const after = open({ done: [prompt.id, raise.id] });
  assert.deepEqual(after.map((row) => row.kind), ["escalation", "finished", "hire"]);

  const later = sessions.map((one) =>
    one.key === "aaaa0003" ? { ...one, waitingSince: Date.parse("2026-11-02T14:00:00.000Z") } : one,
  );
  const next = Notices.open({ feed: { ...feed, done: [prompt.id] }, sessions: later, busy: {} });
  assert.equal(next.filter((row) => row.kind === "prompt").length, 1);
});

test("what settled reads newest first, with the agent's name where the conversation is known", () => {
  const earlier = Notices.earlier({
    sessions,
    feed: {
      ...feed,
      earlier: [
        { id: "a", at: "2026-11-02T08:00:00.000Z", how: "answered", who: "aaaa0001", where: "#terminal", what: "Old" },
        { id: "b", at: "2026-11-02T09:00:00.000Z", how: "done", who: "the user's note", where: "#menu", what: "New" },
      ],
    },
  });
  assert.deepEqual(
    earlier.map(({ id, who }) => [id, who]),
    [
      ["b", "the user's note"],
      ["a", "Ivy"],
    ],
  );
});
