import assert from "node:assert/strict";
import { test } from "node:test";
import { Plain } from "./plain.ts";

test("markers leave the words, and an identifier or a path keeps every character", () => {
  assert.equal(
    Plain.of("**Done** with `server/utils/index.ts` and snake_case_names, see [the doc](https://x.y/z) and ![chart](c.png)"),
    "Done with server/utils/index.ts and snake_case_names, see the doc and chart",
  );
  assert.equal(Plain.of("*one* and _two_ and ~~three~~"), "one and two and three");
});

test("blocks join into one line, and a fence keeps its code", () => {
  assert.equal(Plain.of("# Title\n\n> quote\n\n- one\n- two\n\n1. first"), "Title quote one two first");
  assert.equal(Plain.of("run:\n\n```sh\npnpm test\n```\n\n| a | b |\n|---|---|\n| 1 | 2 |"), "run: pnpm test a b 1 2");
  assert.equal(Plain.of("two\nlines"), "two lines");
});

test("a mention and a scoped package stay as typed", () => {
  assert.equal(Plain.of("@Jude and @all, bump @cela/design"), "@Jude and @all, bump @cela/design");
  assert.equal(Plain.of("a &amp; b"), "a & b");
  assert.equal(Plain.of(""), "");
});
