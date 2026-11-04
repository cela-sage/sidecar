import assert from "node:assert/strict";
import { test } from "node:test";
import type { ConversationBlock } from "./conversation-blocks.ts";
import { ConversationFolds } from "./conversation-folds.ts";
import type { ConversationTurn } from "./conversation-turn.ts";

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const turn = (at: number, text: string, role: ConversationTurn["role"] = "assistant"): ConversationTurn => ({ at, role, text });

const you = (at: number, text: string): ConversationBlock => ({
  kind: "you",
  key: `${at}-0`,
  turn: turn(at, text, "user"),
  text,
  images: [],
});
const said = (at: number): ConversationBlock => ({ kind: "said", key: `${at}-1`, turn: turn(at, "Done.") });
const tools = (at: number): ConversationBlock => ({
  kind: "tools",
  key: `${at}-2`,
  turns: [
    { ...turn(at, ""), kind: "acting", tool: "Bash", call: { kind: "run", command: "pnpm test" } },
    { ...turn(at + 1, ""), kind: "acting", tool: "Edit", call: { kind: "edit", path: "/src/menu.ts" } },
  ],
});
const asking: ConversationBlock = {
  kind: "asking",
  key: "ask",
  ask: { key: "abcd1234", ref: "r", at: "", questions: [], picks: {}, isAnswering: false, isMissed: false },
};

const shownOf = (blocks: ConversationBlock[], hidden: string[]): ReturnType<typeof ConversationFolds.of> =>
  ConversationFolds.of({ blocks, hidden: new Set(hidden), results: new Map(), clock });

test("a hidden turn is one stub with your words and its time, and a hidden tool group names its calls", () => {
  const blocks = [you(36_000_000, "Review the row menu"), said(36_000_001), tools(36_000_002), you(40_000_000, "Thanks")];
  const [stub, next, ...rest] = shownOf(blocks, ["turn/36000000-0"]);
  assert.deepEqual(stub, {
    kind: "fold",
    key: "fold-turn/36000000-0",
    id: "turn/36000000-0",
    of: "turn",
    lead: "Review the row menu",
    words: "",
    meta: "turn · 10:00",
  });
  assert.equal(next?.kind === "you" && next.fold, "turn/40000000-0");
  assert.deepEqual(rest, []);

  const relay: ConversationBlock = { kind: "channel", key: "5-0", at: 5, words: "Please look", hints: [] };
  const [relayStub] = shownOf([relay, said(6)], ["turn/5-0"]);
  assert.equal(relayStub?.kind === "fold" && relayStub.meta, "turn");

  const [, , hiddenTools] = shownOf(blocks, ["tools/36000002-2"]);
  assert.deepEqual(hiddenTools, {
    kind: "fold",
    key: "fold-tools/36000002-2",
    id: "tools/36000002-2",
    of: "tools",
    words: "Ran pnpm test, Edited menu.ts",
    meta: "tools · 2 calls",
  });
});

test("a turn that holds a question stays open whatever was stored", () => {
  const shown = shownOf([you(1000, "Pick one"), asking], ["turn/1000-0"]);
  assert.deepEqual(
    shown.map((block) => block.kind),
    ["you", "asking"],
  );
  assert.equal(shown[0]?.kind === "you" && shown[0].fold, undefined);
});
