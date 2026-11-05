import assert from "node:assert/strict";
import { test } from "node:test";
import type { BoardItem } from "../../shared/types/turn.ts";
import { TurnBoard } from "./turn-board.ts";

const item = (id: number, status: BoardItem["status"], doing?: string): BoardItem => ({
  id: String(id),
  subject: `Item ${id}`,
  status,
  ...(doing ? { doing } : {}),
});

const BOARD: BoardItem[] = [
  item(1, "completed"),
  item(2, "in_progress", "Doing two"),
  item(3, "pending"),
  item(4, "pending"),
  item(5, "pending"),
  item(6, "pending"),
  item(7, "pending"),
  item(8, "completed"),
];

const subjects = (items: BoardItem[]): string[] => items.map((one) => one.subject);

test("running, the first line is what it is on and four more follow", () => {
  const view = TurnBoard.of(BOARD, { isRunning: true, isWhole: false });
  assert.equal(view.head, "Doing two");
  assert.equal(view.on?.id, "2");
  assert.deepEqual(subjects(view.items), ["Item 3", "Item 4", "Item 5", "Item 6"]);
  assert.equal(view.more, "+1 pending, 2 completed");
});

test("a first line with no active form reads the subject", () => {
  const view = TurnBoard.of([item(1, "in_progress")], { isRunning: true, isWhole: false });
  assert.equal(view.head, "Item 1");
  assert.equal(view.more, undefined);
});

test("every item shows what is open and then what is done, newest first", () => {
  const view = TurnBoard.of(BOARD, { isRunning: true, isWhole: true });
  assert.deepEqual(subjects(view.items), ["Item 3", "Item 4", "Item 5", "Item 6", "Item 7", "Item 8", "Item 1"]);
  assert.equal(view.more, "Show less");
});

test("with the turn over, the first line counts and the doing item joins the list", () => {
  const view = TurnBoard.of(BOARD, { isRunning: false, isWhole: false });
  assert.equal(view.head, undefined);
  assert.equal(view.rest, "6 open · 2 done");
  assert.deepEqual(subjects(view.items), ["Item 2", "Item 3", "Item 4", "Item 5", "Item 6"]);
  assert.equal(view.more, "+1 pending, 2 completed");
});

test("nothing to show means no more line", () => {
  const view = TurnBoard.of([item(1, "pending")], { isRunning: false, isWhole: false });
  assert.equal(view.more, undefined);
  assert.equal(view.rest, "1 open");
});

test("the count and its tip read done of all", () => {
  const view = TurnBoard.of(BOARD, { isRunning: false, isWhole: false });
  assert.equal(view.count, "2/8");
  assert.equal(view.countTip, "2 of 8 done");
});

test("a board with everything done is gone", () => {
  assert.equal(TurnBoard.isLive(BOARD), true);
  assert.equal(TurnBoard.isLive([item(1, "completed")]), false);
  assert.equal(TurnBoard.isLive([]), false);
});
