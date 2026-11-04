import type { BlockedRow } from "../../shared/types/blocked.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { NoticeRow } from "../../shared/types/notices.ts";
import type { LiveSession } from "../../shared/types/session.ts";
import type { AskedQuestion } from "../stores/questions.ts";
import { NoticeCards } from "./notice-cards.ts";

const session = (key: string, name: string): LiveSession => ({
  id: key,
  key,
  name,
  cwd: "/r",
  presence: "online",
  artifacts: [],
});
const sessions = [session("aaaa0001", "[Cela] IC palette tokens"), session("bbbb0002", "[Cela] IC rows menu")];
const projectOf = ({ slug, token }: { slug?: string; token?: string }) => (slug || token ? "Cela" : undefined);

const raise = (post: string, at: string): NoticeRow => ({
  id: `raise:${post}`,
  kind: "raise",
  slug: "palette",
  who: "Tokens",
  where: "#palette",
  what: "Should the tab close on exit?",
  at,
  target: {
    kind: "raise",
    raise: {
      slug: "palette",
      title: "Palette",
      post,
      from: "aaaa0001",
      text: "@boss Should the tab close on exit?",
      at,
    },
  },
});

const prompt: NoticeRow = {
  id: "prompt:bbbb0002:5",
  kind: "prompt",
  who: "Rows",
  where: "#rows",
  what: "Waits on your answer",
  at: "2026-11-03T10:20:00.000Z",
  target: { kind: "conversation", key: "bbbb0002" },
};

const asked = (
  ref: string,
  key: string,
  questions: AskedQuestion["questions"],
  picks: Record<string, string> = {},
): AskedQuestion => ({
  key,
  ref,
  at: "2026-11-03T10:10:00.000Z",
  questions,
  picks,
  isAnswering: false,
  isMissed: false,
});

const build = (rows: NoticeRow[], open: AskedQuestion[] = []) =>
  NoticeCards.cardsOf({ rows, asks: [], asked: open, sessions, projectOf });

test("an escalation reads the agent that asked from its conversation title, with its face and name, not the raw title", () => {
  const row: NoticeRow = {
    id: "ask:palette:t1",
    kind: "escalation",
    slug: "palette",
    who: "x",
    where: "#palette",
    what: "Which red?",
    at: "2026-11-03T10:00:00.000Z",
    target: { kind: "document", slug: "palette" },
  };
  const ask = {
    slug: "palette",
    title: "Palette",
    thread: "t1",
    kind: "escalation" as const,
    question: "Which red?",
    options: ["A,B"],
    from: "[Cela] IC palette tokens",
    at: row.at,
  };
  const [card] = NoticeCards.cardsOf({
    rows: [row],
    asks: [ask],
    asked: [],
    sessions: [{ ...sessions[0]!, agent: { name: "Tokens", icon: "x" } as never }],
    projectOf,
  });
  assert.equal(card?.speaker?.key, "aaaa0001");
  assert.equal(card?.name, "Tokens");
  const [gone] = NoticeCards.cardsOf({
    rows: [row],
    asks: [{ ...ask, from: "[Cela] IC palette tokens work" }],
    asked: [],
    sessions,
    projectOf,
  });
  assert.equal(gone?.name, "tokens work");
});

test("a raise is a mention card with the project in front of its channel, and the speaker from the sessions", () => {
  const [card] = build([raise("p1", "2026-11-03T10:00:00.000Z")]);
  assert.equal(card?.kind, "mention");
  assert.equal(card?.where, "Cela · #palette");
  assert.equal(card?.speaker?.key, "aaaa0001");
});

test("conversations stopped for want of a login are one card for all of them, and none stopped is no card", () => {
  const login = (keys: string[]) =>
    NoticeCards.cardsOf({ rows: [], asks: [], asked: [], login: { keys, since: 1_000 }, sessions, projectOf });
  assert.deepEqual(login([]), []);
  const [many] = login(["aaaa0001", "bbbb0002"]);
  assert.equal(many?.kind, "login");
  assert.equal(many?.name, "Claude Code");
  assert.equal(many?.where, "2 conversations");
  assert.equal(
    many?.text,
    "Not logged in, so 2 conversations stopped. They send their ask again when the login lands.",
  );
  assert.equal(many?.speaker, undefined);
  const [one] = login(["aaaa0001"]);
  assert.equal(one?.text, "Not logged in, so 1 conversation stopped. It sends its ask again when the login lands.");
  assert.equal(one?.id, "login:1000");
});

test("a door question is a question card, and a ask with a tool is a permission card with the tool's whole input", () => {
  const long = `git push ${"x".repeat(900)}`;
  const cards = build(
    [],
    [
      asked("tu1", "aaaa0001", [
        { question: "Which color?", header: "Color", options: [{ label: "Red" }, { label: "Blue" }] },
      ]),
      asked("permission-1", "bbbb0002", [
        {
          question: "Allow Bash: git push?",
          closed: true,
          tool: { name: "Bash", input: long },
          options: [{ label: "Allow once" }, { label: "No" }],
        },
      ]),
    ],
  );
  assert.deepEqual(
    cards.map((one) => one.kind),
    ["question", "permission"],
  );
  const [question, permission] = cards;
  assert.equal(question?.kind === "question" && question.tag, "Color");
  assert.equal(permission?.kind === "permission" && permission.text, long);
  assert.equal(permission?.kind === "permission" && permission.tag, "Bash");
});

test("several questions show one at a time, the next one after each pick", () => {
  const two = [
    { question: "First?", header: "Steps", options: [{ label: "A" }] },
    { question: "Second?", header: "Steps", options: [{ label: "B" }] },
  ];
  const [first] = build([], [asked("tu2", "aaaa0001", two)]);
  const [second] = build([], [asked("tu2", "aaaa0001", two, { "First?": "A" })]);
  assert.equal(first?.text, "First?");
  assert.equal(first?.kind === "question" && first.tag, "Steps · 1 of 2");
  assert.equal(second?.text, "Second?");
  assert.equal(second?.kind === "question" && second.tag, "Steps · 2 of 2");
});

test("a pick-any question says so in its tag", () => {
  const [card] = build(
    [],
    [asked("tu3", "aaaa0001", [{ question: "Which?", header: "Scope", multi: true, options: [{ label: "A" }] }])],
  );
  assert.equal(card?.kind === "question" && card.tag, "Scope · pick any");
});

test("a question answered from a card leaves no Open-only card behind while the conversation's status catches up", () => {
  const since = Date.parse(prompt.at);
  const after = (askedAt: Record<string, number>) =>
    NoticeCards.cardsOf({ rows: [prompt], asks: [], asked: [], askedAt, sessions, projectOf });
  assert.deepEqual(
    after({ bbbb0002: since + 200 }).map((one) => one.kind),
    [],
  );
  assert.deepEqual(
    after({ bbbb0002: since - 60_000 }).map((one) => one.kind),
    ["waits"],
  );
  assert.deepEqual(
    after({}).map((one) => one.kind),
    ["waits"],
  );
});

test("a conversation that waits with no open question is an Open-only card, and one with a question is not doubled", () => {
  assert.deepEqual(
    build([prompt]).map((one) => one.kind),
    ["waits"],
  );
  const withQuestion = build([prompt], [asked("tu4", "bbbb0002", [{ question: "Which?", options: [{ label: "A" }] }])]);
  assert.deepEqual(
    withQuestion.map((one) => one.kind),
    ["question"],
  );
});

test("only a recent block that nobody answered rises as a card", () => {
  const row = {
    id: "a",
    key: "k",
    what: "w",
    command: "git push",
    reason: "[Remote Repoint]",
    at: Date.now(),
    state: "blocked" as const,
  };
  const built = (blocked: BlockedRow[]): string[] =>
    NoticeCards.cardsOf({ rows: [], asks: [], asked: [], blocked, sessions: [], projectOf: () => undefined }).map(
      (one) => one.kind,
    );
  assert.deepEqual(built([row]), ["blocked"]);
  assert.deepEqual(built([{ ...row, state: "refused" }]), ["blocked"]);
  assert.deepEqual(built([{ ...row, state: "approved" }]), []);
  assert.deepEqual(built([{ ...row, state: "retrying" }]), []);
  assert.deepEqual(built([{ ...row, isGone: true }]), []);
  assert.deepEqual(built([{ ...row, at: Date.now() - 2 * 60 * 60 * 1000 }]), []);
});
