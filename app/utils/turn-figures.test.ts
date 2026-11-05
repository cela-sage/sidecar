import assert from "node:assert/strict";
import { test } from "node:test";
import type { RunningRow, WorkedTurn } from "../../shared/types/turn.ts";
import { TurnFigures } from "./turn-figures.ts";

const worked = (over: Partial<WorkedTurn> = {}): WorkedTurn => ({
  at: 0,
  until: 0,
  ms: 434_000,
  isOpen: false,
  isStopped: false,
  own: 48_000,
  agents: 3,
  agentTokens: 19_000,
  newInput: 210_000,
  cacheReads: 5_200_000,
  usd: 1.42,
  ...over,
});

test("a time reads as the drawing does, and keeps its seconds so it does not jump in width", () => {
  assert.equal(TurnFigures.span(48_000), "48 s");
  assert.equal(TurnFigures.span(86_000), "1 min 26 s");
  assert.equal(TurnFigures.span(120_000), "2 min 0 s");
  assert.equal(TurnFigures.span(3_780_000), "1 h 3 min");
});

test("tokens read exact under a thousand, then in k and M", () => {
  assert.equal(TurnFigures.tokens(480), "480");
  assert.equal(TurnFigures.tokens(3500), "3.5k");
  assert.equal(TurnFigures.tokens(3000), "3k");
  assert.equal(TurnFigures.tokens(67_400), "67k");
  assert.equal(TurnFigures.tokens(999_700), "1M");
  assert.equal(TurnFigures.tokens(5_200_000), "5.2M");
});

test("a finished turn says what it took, with its agents", () => {
  assert.equal(TurnFigures.workedLine(worked()), "Worked 7 min 14 s · ↓ 67k with 3 agents");
  assert.equal(TurnFigures.workedLine(worked({ agents: 1, agentTokens: 300, own: 205 })), "Worked 7 min 14 s · ↓ 505 with 1 agent");
  assert.equal(TurnFigures.workedLine(worked({ agents: 0, agentTokens: 0, own: 0 })), "Worked 7 min 14 s");
});

test("a stopped turn says about, rounded, and the time alone with no tokens", () => {
  assert.equal(
    TurnFigures.workedLine(worked({ isStopped: true, ms: 72_000, own: 3100, agents: 0, agentTokens: 0 })),
    "Stopped after 1 min 12 s · about ↓ 3k",
  );
  assert.equal(
    TurnFigures.workedLine(worked({ isStopped: true, ms: 5000, own: 0, agents: 0, agentTokens: 0 })),
    "Stopped after 5 s",
  );
});

test("the tooltip splits the agents and adds the cost", () => {
  assert.equal(
    TurnFigures.workedTip(worked()),
    "This conversation ↓ 48k · 3 agents ↓ 19k\nNew input 210k · Cache reads 5.2M · $1.42",
  );
  assert.equal(
    TurnFigures.workedTip(worked({ agents: 0, agentTokens: 0, newInput: 14_000, cacheReads: 310_000, usd: 0 })),
    "New input 14k · Cache reads 310k",
  );
  assert.ok(TurnFigures.workedTip(worked({ isStopped: true, usd: 0.21 })).endsWith("about $0.21"));
  assert.ok(TurnFigures.workedTip(worked({ usd: 0.001 })).endsWith("$0.01"));
});

test("money reads in dollars and cents, and a tiny sum is never zero", () => {
  assert.equal(TurnFigures.money(124.494), "$124.49");
  assert.equal(TurnFigures.money(0.002), "$0.01");
});

test("an older mod shows the time alone, and the live figure is rounded with an estimate in its tip", () => {
  assert.equal(TurnFigures.liveLine(86_000), "1 min 26 s");
  const live = { startedAt: 0, own: 3500, agents: 2, agentTokens: 12_000 };
  assert.equal(TurnFigures.liveLine(86_000, live), "1 min 26 s · ↓ 16k with 2 agents");
  assert.equal(TurnFigures.liveLine(5000, { ...live, own: 40, agents: 0, agentTokens: 0 }), "5 s · ↓ <1k");
  assert.equal(TurnFigures.liveTip(live), "This conversation ↓ 3.5k · 2 agents ↓ 12k. An estimate until each step ends");
});

test("what runs counts by kind, or all together when narrow", () => {
  const rows = (kinds: RunningRow["kind"][]): RunningRow[] =>
    kinds.map((kind, at) => ({ id: String(at), kind, name: "x", canStop: true }));
  assert.equal(TurnFigures.runningCount(rows(["agent", "agent", "shell"]), false), "2 agents · 1 shell");
  assert.equal(TurnFigures.runningCount(rows(["shell"]), false), "1 shell");
  assert.equal(TurnFigures.runningCount(rows(["agent", "agent", "shell"]), true), "3 running");
});

test("a row says its time and tokens, and a shell its time alone", () => {
  const row: RunningRow = { id: "a", kind: "agent", name: "x", canStop: true, startedAt: 1000, tokens: 9000 };
  assert.equal(TurnFigures.rowMeta(row, 121_000), "2 min · ↓ 9k");
  assert.equal(TurnFigures.rowMeta({ ...row, kind: "shell", tokens: undefined }, 1_081_000), "18 min");
});

test("a message says its time today and its day before that", () => {
  const now = new Date(2026, 10, 4, 12, 0).getTime();
  assert.equal(TurnFigures.sentAt(new Date(2026, 10, 4, 10, 42).getTime(), now), "10:42");
  assert.equal(TurnFigures.sentAt(new Date(2026, 10, 3, 18, 2).getTime(), now), "3 Nov · 18:02");
});
