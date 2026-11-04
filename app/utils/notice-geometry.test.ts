import assert from "node:assert/strict";
import { test } from "node:test";
import { NoticeGeometry, type Shape } from "./notice-geometry.ts";

const win = { width: 1280, height: 900 };
const at = (fromRight: number, y: number) => ({ x: win.width - fromRight, y });
const mention: Shape = { kind: "mention", options: 0, isFull: false, isReplying: false, grow: 0 };
const ask = (options: number): Shape => ({ kind: "question", options, isFull: false, isReplying: false, grow: 0 });
const perm: Shape = { kind: "permission", options: 3, isFull: false, isReplying: false, grow: 0 };

test("a card is 168 tall, 212 with its reply open, and a question is 198, or 234 with four options", () => {
  assert.equal(NoticeGeometry.heightOf(mention), 168);
  assert.equal(NoticeGeometry.heightOf({ ...mention, isReplying: true }), 212);
  assert.equal(NoticeGeometry.heightOf(ask(2)), 198);
  assert.equal(NoticeGeometry.heightOf(ask(4)), 234);
  assert.equal(NoticeGeometry.heightOf(perm), 168);
  assert.equal(NoticeGeometry.heightOf({ ...mention, kind: "login" }), 168);
  assert.equal(NoticeGeometry.heightOf({ ...perm, isFull: true }), 336);
});

test("a stopped card is 168 for one conversation, a row each for several, four rows and a more line past that", () => {
  const stopped = (rows: number, isFull = false): Shape => ({ ...mention, kind: "stopped", options: rows, isFull });
  assert.equal(NoticeGeometry.heightOf(stopped(1)), 168);
  assert.equal(NoticeGeometry.heightOf(stopped(3)), 168 + 3 * 26);
  assert.equal(NoticeGeometry.heightOf(stopped(4)), 168 + 4 * 26);
  assert.equal(NoticeGeometry.heightOf(stopped(7)), 168 + 5 * 26);
  assert.equal(NoticeGeometry.heightOf(stopped(7, true)), 168 + 8 * 26);
  assert.equal(NoticeGeometry.heightOf(stopped(4, true)), 168 + 4 * 26);
});

test("an opened card grows by what its text needs, never past the window, and the others make room", () => {
  const room = (extra: number) => NoticeGeometry.growOf({ shape: mention, room: extra, limit: 700 });
  assert.equal(room(90), 90);
  assert.equal(room(900), 700 - 168);
  assert.equal(room(-5), 0);
  assert.equal(NoticeGeometry.heightOf({ ...mention, grow: 90 }), 258);
  const { slots } = NoticeGeometry.layout([{ ...mention, grow: 90 }, mention], true);
  assert.deepEqual(
    slots.map((one) => [one.top, one.height]),
    [
      [0, 258],
      [266, 168],
    ],
  );
});

test("a swipe follows the finger to the right, drags with friction to the left, and fades with the distance", () => {
  assert.equal(NoticeGeometry.pulled(100), 100);
  assert.equal(NoticeGeometry.pulled(-100), -25);
  assert.equal(NoticeGeometry.fadeOf(0, 380), 1);
  assert.ok(NoticeGeometry.fadeOf(190, 380) < 1 && NoticeGeometry.fadeOf(190, 380) > 0);
  assert.ok(NoticeGeometry.fadeOf(380, 380) < 0.2);
  assert.equal(NoticeGeometry.fadeOf(-50, 380), 1);
});

test("letting go past 40% of the width or on a flick above 0.11 px per ms takes the card, anything less sends it back", () => {
  const swiped = (offset: number, velocity: number) => NoticeGeometry.isSwiped({ offset, width: 380, velocity });
  assert.equal(swiped(152, 0), true);
  assert.equal(swiped(151, 0.05), false);
  assert.equal(swiped(40, 0.2), true);
  assert.equal(swiped(40, 0.11), false);
  assert.equal(swiped(7, 5), false);
  assert.equal(swiped(-200, 5), false);
});

test("the velocity is read over the last 100 ms of the gesture", () => {
  const samples = [
    { at: 0, x: 0 },
    { at: 400, x: 300 },
    { at: 450, x: 310 },
    { at: 500, x: 320 },
  ];
  assert.equal(NoticeGeometry.velocityOf(samples), 20 / 100);
  assert.equal(NoticeGeometry.velocityOf([{ at: 0, x: 10 }]), 0);
  assert.equal(NoticeGeometry.velocityOf([]), 0);
});

test("stacked, every card takes the front card's height and the ones behind drop 8 and shrink by 0.04", () => {
  const { slots, height } = NoticeGeometry.layout([ask(2), mention, mention], false);
  assert.deepEqual(
    slots.map((one) => one.height),
    [198, 198, 198],
  );
  assert.deepEqual(
    slots.map((one) => one.top),
    [0, 8, 16],
  );
  assert.deepEqual(
    slots.map((one) => one.scale),
    [1, 0.96, 0.92],
  );
  assert.equal(height, 198 + 16);
});

test("apart, each card keeps its own height with 8 between them", () => {
  const { slots, height } = NoticeGeometry.layout([ask(4), perm, mention], true);
  assert.deepEqual(
    slots.map((one) => [one.top, one.height]),
    [
      [0, 234],
      [242, 168],
      [418, 168],
    ],
  );
  assert.equal(height, 234 + 8 + 168 + 8 + 168);
  assert.deepEqual(NoticeGeometry.layout([], true), { slots: [], height: 0 });
});

test("confirmations come before mentions, and each group is newest first", () => {
  const list = [
    { id: "m-old", kind: "mention" as const, at: "2026-11-03T10:00:00Z" },
    { id: "q-old", kind: "question" as const, at: "2026-11-03T10:01:00Z" },
    { id: "m-new", kind: "mention" as const, at: "2026-11-03T10:05:00Z" },
    { id: "p-new", kind: "permission" as const, at: "2026-11-03T10:03:00Z" },
  ];
  assert.deepEqual(
    NoticeGeometry.ordered(list).map((one) => one.id),
    ["p-new", "q-old", "m-new", "m-old"],
  );
});

test("step 2 is 40 wide at the right edge under the top bar and 180 tall", () => {
  assert.equal(NoticeGeometry.stepOf(at(10, 54), win), "step2");
  assert.equal(NoticeGeometry.stepOf(at(40, 233), win), "step2");
  assert.equal(NoticeGeometry.stepOf(at(10, 53), win), undefined);
  assert.equal(NoticeGeometry.stepOf(at(10, 234), win), "step3");
});

test("step 1 is 64 wide on step 2's left and reaches 16 above it", () => {
  assert.equal(NoticeGeometry.stepOf(at(60, 38), win), "step1");
  assert.equal(NoticeGeometry.stepOf(at(60, 233), win), "step1");
  assert.equal(NoticeGeometry.stepOf(at(60, 37), win), undefined);
  assert.equal(NoticeGeometry.stepOf(at(104, 100), win), "step1");
  assert.equal(NoticeGeometry.stepOf(at(105, 100), win), undefined);
});

test("step 3 is 104 wide and 64 tall, under both", () => {
  assert.equal(NoticeGeometry.stepOf(at(70, 240), win), "step3");
  assert.equal(NoticeGeometry.stepOf(at(70, 297), win), "step3");
  assert.equal(NoticeGeometry.stepOf(at(70, 298), win), undefined);
  assert.equal(NoticeGeometry.stepOf(at(104, 240), win), "step3");
  assert.equal(NoticeGeometry.stepOf(at(105, 240), win), undefined);
});

test("the stack's own area runs from its left edge to the window's, and a little under it for the More button", () => {
  assert.equal(NoticeGeometry.isInStack(at(396, 54), win, 200), true);
  assert.equal(NoticeGeometry.isInStack(at(397, 54), win, 200), false);
  assert.equal(NoticeGeometry.isInStack(at(100, 53), win, 200), false);
  assert.equal(NoticeGeometry.isInStack(at(100, 54 + 200 + 44), win, 200), true);
  assert.equal(NoticeGeometry.isInStack(at(100, 54 + 200 + 45), win, 200), false);
});

test("every step wakes the edge first, and step 2 wakes the whole stack only once the edge is out", () => {
  const call = (point: { x: number; y: number }, sight: "away" | "edge" = "away", stackHeight = 168) =>
    NoticeGeometry.wakeAt({ point, win, sight, stackHeight });
  assert.equal(call(at(10, 100)), "edge");
  assert.equal(call(at(60, 100)), "edge");
  assert.equal(call(at(70, 250)), "edge");
  assert.equal(call(at(200, 100)), undefined);
  assert.equal(call(at(10, 100), "edge"), "whole");
  assert.equal(call(at(60, 100), "edge"), "edge");
  assert.equal(call(at(70, 250), "edge"), "edge");
  assert.equal(call(at(200, 100), "edge"), undefined);
});

test("the edge itself wakes the whole stack, down to where three cards reach past step 2", () => {
  const edge = { win, sight: "edge" as const, stackHeight: 400 };
  assert.equal(NoticeGeometry.wakeAt({ ...edge, point: at(10, 300) }), "whole");
  assert.equal(NoticeGeometry.wakeAt({ ...edge, point: at(10, 460) }), undefined);
  assert.equal(NoticeGeometry.wakeAt({ ...edge, sight: "away", point: at(10, 300) }), undefined);
});

test("a line on a permission or a block makes the card as tall as the frames draw it", () => {
  const permission: Shape = { kind: "permission", options: 0, isFull: false, isReplying: false, grow: 0 };
  assert.equal(NoticeGeometry.heightOf(permission), 168);
  assert.equal(NoticeGeometry.heightOf({ ...permission, lineChars: 51 }), 198);
  assert.equal(NoticeGeometry.heightOf({ ...permission, kind: "blocked", lineChars: 91 }), 214);
});
