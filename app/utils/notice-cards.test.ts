import type { BlockedRow } from "../../shared/types/blocked.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { NoticeRow } from "../../shared/types/notices.ts";
import type { LiveSession } from "../../shared/types/session.ts";
import type { StoppedRow } from "../../shared/types/stopped.ts";
import type { AskedQuestion } from "../stores/questions.ts";
import { NoticeCards, type CardsInput, type StackCard, type StoppedBatch, type StoppedCard } from "./notice-cards.ts";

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

test("a recent block rises as a card, and the card says where its retry stands", () => {
  const row = {
    id: "a",
    key: "k",
    what: "w",
    command: "git push",
    reason: "[Remote Repoint]",
    at: Date.now(),
    state: "blocked" as const,
  };
  const built = (blocked: BlockedRow[]): StackCard[] =>
    NoticeCards.cardsOf({ rows: [], asks: [], asked: [], blocked, sessions: [], projectOf: () => undefined });
  const lineOf = (state: BlockedRow["state"]): string | undefined => {
    const [card] = built([{ ...row, state }]);
    return card && NoticeCards.lineOf(card);
  };
  assert.deepEqual(
    built([row]).map((one) => one.kind),
    ["blocked"],
  );
  assert.equal(lineOf("blocked"), "Auto mode: [Remote Repoint]. Approving adds no rule.");
  assert.equal(lineOf("approved"), "Approved. It retries when this turn ends, and auto mode checks it again.");
  assert.equal(lineOf("retrying"), "A turn started there, and auto mode checks it again.");
  assert.equal(lineOf("refused"), "Auto mode refused it again, so it stays in Recently blocked.");
  assert.equal(lineOf("letgo"), "The model didn't retry it, so it stays in Recently blocked.");
  assert.deepEqual(built([{ ...row, isGone: true }]), []);
  assert.deepEqual(built([{ ...row, at: Date.now() - 2 * 60 * 60 * 1000 }]), []);
});

const ENOTFOUND = "API Error: Can't reach the API server — check your internet or DNS (ENOTFOUND)";
const SLEEP = "API Error: Your computer went to sleep mid-response. The response above may be incomplete.";
const stoppedRow = (key: string, words = ENOTFOUND, at = 1000): StoppedRow => ({ key, at, words });
const stoppedCard = (stopped: NonNullable<CardsInput["stopped"]>) =>
  NoticeCards.cardsOf({ rows: [], asks: [], asked: [], stopped, sessions, projectOf }).filter(
    (one): one is StoppedCard => one.kind === "stopped",
  );

test("one conversation that stopped is a normal card with its own face, and none is no card", () => {
  assert.deepEqual(stoppedCard({ rows: [] }), []);
  const [card] = stoppedCard({ rows: [stoppedRow("aaaa0001")] });
  assert.equal(card?.name, "palette tokens");
  assert.equal(card?.text, "Can't reach the API server — check your internet or DNS (ENOTFOUND)");
  assert.equal(card?.act, "Continue");
  assert.equal(card?.speaker?.key, "aaaa0001");
});

test("several are one card named for Claude Code, with the cause once when they share it", () => {
  const [card] = stoppedCard({ rows: [stoppedRow("aaaa0001"), stoppedRow("bbbb0002")] });
  assert.equal(card?.name, "Claude Code");
  assert.equal(card?.where, "2 conversations");
  assert.equal(card?.act, "Continue all 2");
  assert.equal(card?.isMixed, false);
  assert.equal(card?.text, "Can't reach the API server — check your internet or DNS (ENOTFOUND)");
});

test("different causes say so, and each row carries its own", () => {
  const [card] = stoppedCard({ rows: [stoppedRow("aaaa0001"), stoppedRow("bbbb0002", SLEEP)] });
  assert.equal(card?.text, "2 conversations stopped, for different causes");
  assert.equal(card?.isMixed, true);
  assert.deepEqual(
    card?.lines.map((one) => one.cause),
    ["Can't reach the API server — check your internet or DNS (ENOTFOUND)", "Your computer went to sleep mid-response"],
  );
});

test("a press reads a check or why nothing was sent, and the card names how many arrived", () => {
  const rows = [stoppedRow("aaaa0001"), stoppedRow("bbbb0002")];
  const batch = (results: StoppedBatch["results"]): StoppedBatch => ({ total: 2, rows, results, isSending: false });
  const [sent] = stoppedCard({
    rows: [],
    batch: batch({
      aaaa0001: { key: "aaaa0001", isSent: true },
      bbbb0002: { key: "bbbb0002", isSent: false, why: "working" },
    }),
  });
  assert.equal(sent?.status, "Sent continue to 1 of 2");
  assert.deepEqual(
    sent?.lines.map((one) => one.note),
    ["Sent", "Working again, so not sent"],
  );
  const [none] = stoppedCard({
    rows: [],
    batch: batch({
      aaaa0001: { key: "aaaa0001", isSent: false, why: "moved" },
      bbbb0002: { key: "bbbb0002", isSent: false, why: "offline" },
    }),
  });
  assert.equal(none?.status, "Nothing was sent, because they all moved on");
  const [held] = stoppedCard({
    rows: [],
    batch: batch({
      aaaa0001: { key: "aaaa0001", isSent: true },
      bbbb0002: { key: "bbbb0002", isSent: false, why: "failed" },
    }),
  });
  assert.equal(held?.status, "Sent continue to 1 of 2, and rows menu didn't arrive");
  assert.deepEqual(
    held?.lines.map((one) => one.key),
    ["bbbb0002"],
  );
  assert.equal(held?.act, "Continue 1");
  assert.deepEqual(
    held?.pressable.map((one) => one.key),
    ["bbbb0002"],
  );
});
