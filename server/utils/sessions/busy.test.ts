import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { TurnBus } from "./busy.ts";

let dir = "";
before(() => {
  dir = mkdtempSync(join(tmpdir(), "sidecar-busy-"));
  process.env.CLAUDE_CONFIG_DIR = dir;
});
after(() => {
  delete process.env.CLAUDE_CONFIG_DIR;
  rmSync(dir, { recursive: true, force: true });
});

const prompt = { role: "user" as const, text: "/clear" };
const end = { role: "system" as const, kind: "end" };

test("an old mod's rows start and end a turn, and a mod that reports starts it only by its own words", () => {
  TurnBus.heard("aaaa0001", [prompt]);
  assert.deepEqual(TurnBus.snapshot().aaaa0001, { doing: true, asking: false });
  TurnBus.heard("aaaa0001", [end]);
  assert.equal(TurnBus.snapshot().aaaa0001, undefined);

  TurnBus.edge("aaaa0002", { turn: false, at: 1 });
  TurnBus.heard("aaaa0002", [prompt]);
  assert.equal(TurnBus.snapshot().aaaa0002, undefined);
  TurnBus.edge("aaaa0002", { turn: true, at: 2 });
  TurnBus.heard("aaaa0002", [end]);
  assert.deepEqual(TurnBus.snapshot().aaaa0002, { doing: true, asking: false });
  TurnBus.edge("aaaa0002", { turn: false, at: 3 });
  assert.equal(TurnBus.snapshot().aaaa0002, undefined);
});

test("a compaction is its own state, and an edge older than the one a flag holds is dropped", () => {
  TurnBus.edge("aaaa0003", { compact: true, at: 5 });
  assert.deepEqual(TurnBus.snapshot().aaaa0003, { doing: true, asking: false, compacting: true });
  TurnBus.edge("aaaa0003", { compact: false, at: 6 });
  TurnBus.edge("aaaa0003", { compact: true, at: 4 });
  assert.equal(TurnBus.snapshot().aaaa0003, undefined);
});

test("a clear carries the mod's word to the new key, which then reads no turn from its rows", () => {
  TurnBus.edge("aaaa0004", { turn: false, at: 1 });
  TurnBus.moved({ from: "aaaa0004", to: "bbbb0004" });
  TurnBus.heard("bbbb0004", [prompt]);
  assert.equal(TurnBus.snapshot().bbbb0004, undefined);
});
