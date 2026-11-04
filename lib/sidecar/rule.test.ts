import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const LIMIT = 9500;

test("the rule stays under what a hook may add, since past 10,000 characters Claude Code hands over a path and the first 2,000", () => {
  const { length } = readFileSync(new URL("../../rules/sidecar.md", import.meta.url), "utf8");
  assert.ok(length < LIMIT, `rules/sidecar.md is ${length} characters, over ${LIMIT}, so take a line out for each one you add`);
});
