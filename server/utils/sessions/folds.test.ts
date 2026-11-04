import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { read } from "../../../lib/sidecar/events.ts";
import { Folds } from "./folds.ts";

let dir = "";
before(() => {
  dir = mkdtempSync(join(tmpdir(), "sidecar-folds-"));
  process.env.CLAUDE_CONFIG_DIR = dir;
});
after(() => {
  delete process.env.CLAUDE_CONFIG_DIR;
  rmSync(dir, { recursive: true, force: true });
});

test("a fold is kept per conversation and said to every window, and showing it takes it back out", () => {
  Folds.set({ key: "abcd1234", id: "turn/1-0", isHidden: true });
  Folds.set({ key: "abcd1234", id: "turn/1-0", isHidden: true });
  Folds.set({ key: "abcd1234", id: "block/2-1/3", isHidden: true });
  Folds.set({ key: "beef0001", id: "tools/5-2", isHidden: true });
  assert.deepEqual(Folds.snapshot(), { abcd1234: ["turn/1-0", "block/2-1/3"], beef0001: ["tools/5-2"] });
  assert.deepEqual(read().events.at(-1)?.data, { key: "beef0001", ids: ["tools/5-2"] });

  Folds.set({ key: "abcd1234", id: "turn/1-0", isHidden: false });
  Folds.set({ key: "beef0001", id: "tools/5-2", isHidden: false });
  assert.deepEqual(Folds.snapshot(), { abcd1234: ["block/2-1/3"] });
  assert.deepEqual(read().events.at(-1)?.data, { key: "beef0001", ids: [] });
});

test("a removed conversation takes its folds with it", () => {
  Folds.forget("abcd1234");
  assert.deepEqual(Folds.snapshot(), {});
});
