import assert from "node:assert/strict";
import { test } from "node:test";
import { Order } from "./order.ts";

const idOf = (one: { id: string }): string => one.id;
const items = ["a", "b", "c", "d"].map((id) => ({ id }));

test("the saved order leads and an item it does not name follows in the order it came in", () => {
  assert.deepEqual(Order.arranged({ items, saved: ["c", "a"], idOf }).map(idOf), ["c", "a", "b", "d"]);
  assert.deepEqual(Order.arranged({ items, idOf }).map(idOf), ["a", "b", "c", "d"]);
});

test("a moved item lands at its place among the others, and a saved id not shown stays behind them", () => {
  assert.deepEqual(Order.placed({ shown: ["a", "b", "c"], id: "c", to: 0 }), ["c", "a", "b"]);
  assert.deepEqual(Order.placed({ shown: ["a", "b", "c"], saved: ["a", "b", "c"], id: "a", to: 2 }), ["b", "c", "a"]);
  assert.deepEqual(Order.placed({ shown: ["a", "b"], saved: ["x", "a", "b"], id: "b", to: 0 }), ["b", "a", "x"]);
});

test("putting an item back where it stands changes nothing", () => {
  assert.deepEqual(Order.placed({ shown: ["a", "b", "c"], saved: ["a", "b", "c"], id: "b", to: 1 }), ["a", "b", "c"]);
});
