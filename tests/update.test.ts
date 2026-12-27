import "./home.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { Update } from "../shared/utils/update.ts";

test("only a later version is an update", () => {
  assert.ok(Update.isNewer("0.100.0", "0.99.9"));
  assert.ok(Update.isNewer("1.0.0", "0.374.0"));
  assert.ok(!Update.isNewer("0.374.0", "0.374.0"));
  assert.ok(!Update.isNewer("0.99.9", "0.100.0"));
});
