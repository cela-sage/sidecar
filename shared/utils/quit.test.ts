import assert from "node:assert/strict";
import { test } from "node:test";
import { Quit, type QuitEvent, type QuitPhase } from "./quit.ts";

const after = (...events: QuitEvent[]): QuitPhase => events.reduce<QuitPhase>(Quit.next, "open");

test("a quit with no agent online leaves without a question", () => {
  assert.equal(after("quit", "none-online"), "leaving");
});

test("a quit with agents online asks, keeping them is the default, and each answer goes where it says", () => {
  assert.equal(after("quit", "some-online"), "asking");
  const { buttons, cancelId, defaultId, message } = Quit.question(5);
  assert.equal(message, "Stop your 5 agents before you quit?");
  assert.equal(Quit.question(1).message, "Stop your agent before you quit?");
  assert.equal(Quit.answerOf(defaultId), "keep");
  assert.equal(Quit.answerOf(cancelId), "cancel");
  assert.equal(buttons.length, 3);

  assert.equal(after("quit", "some-online", "keep"), "leaving");
  assert.equal(after("quit", "some-online", "cancel"), "open");
  assert.equal(after("quit", "some-online", "stop", "stopped"), "leaving");
  assert.equal(after("quit", "some-online", "stop", "stop-failed"), "open");
});

test("a shutdown or a script leaves from any phase, so nothing ever holds it up", () => {
  const phases: QuitPhase[] = ["open", "counting", "asking", "stopping", "leaving"];
  for (const phase of phases) assert.equal(Quit.next(phase, "unasked"), "leaving");
});

test("a second quit while one is being answered starts nothing, and an answer that arrives late changes nothing", () => {
  assert.equal(after("quit", "quit"), "counting");
  assert.equal(after("quit", "some-online", "quit"), "asking");
  assert.equal(after("unasked", "cancel"), "leaving");
  assert.equal(after("unasked", "stop-failed"), "leaving");
});

test("the count reads the route's keys, and anything else reads as nobody online", () => {
  assert.equal(Quit.onlineIn({ keys: ["aaaa0001", "aaaa0002"] }), 2);
  for (const body of [undefined, {}, { keys: "many" }, "keys"]) assert.equal(Quit.onlineIn(body), 0);
});
