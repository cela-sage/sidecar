import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, test } from "node:test";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { claudeBinary } from "./jobs.ts";
import { StopAll } from "./stop-all.ts";

const row = (key: string, kind: string, pid?: number): Record<string, unknown> => ({
  id: key,
  sessionId: `${key}-1111-2222-3333-444444444444`,
  kind,
  name: `[Cela] ${key}`,
  cwd: "/tmp/work",
  ...(pid ? { pid } : {}),
});

const BEFORE = [
  row("aaaa0001", "background", process.pid),
  row("aaaa0002", "background", process.pid),
  row("aaaa0003", "interactive", process.pid),
  row("aaaa0004", "background"),
];
const AFTER = [row("aaaa0001", "background"), row("aaaa0002", "background"), row("aaaa0003", "interactive", process.pid)];

let root: string;
let env: { name: string; had: boolean; was?: string }[] = [];

const standIn = (onStop: string): void => {
  const path = join(root, "claude");
  writeFileSync(join(root, "before.json"), JSON.stringify(BEFORE));
  writeFileSync(join(root, "after.json"), JSON.stringify(AFTER));
  writeFileSync(
    path,
    `#!/bin/sh
if [ "$1" = agents ]; then
  if [ -e "${root}/stopped" ]; then cat "${root}/after.json"; else cat "${root}/before.json"; fi
  exit 0
fi
echo "$*" >> "${root}/calls"
${onStop}
`,
  );
  chmodSync(path, 0o755);
  process.env.CLAUDE_BIN = path;
  assert.equal(claudeBinary(), path, "the test must never reach the real claude");
};

const calls = (): string[] => {
  const log = join(root, "calls");
  return existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : [];
};

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "stop-all-"));
  env = ["CLAUDE_CONFIG_DIR", "CLAUDE_BIN"].map((name) => ({ name, had: name in process.env, was: process.env[name] }));
  process.env.CLAUDE_CONFIG_DIR = root;
});

afterEach(() => {
  for (const { name, had, was } of env) {
    if (had) process.env[name] = was ?? "";
    else delete process.env[name];
  }
  rmSync(root, { recursive: true, force: true });
});

test("it counts the background conversations online alone, runs the command once and reports who went offline", async () => {
  standIn(`touch "${root}/stopped"`);
  assert.deepEqual(await StopAll.online(), ["aaaa0001", "aaaa0002"]);
  assert.deepEqual(calls(), []);
  assert.deepEqual(await StopAll.stop(), { stopped: ["aaaa0001", "aaaa0002"], still: [] });
  assert.deepEqual(calls(), ["daemon stop --any"]);
});

test("no agent online runs nothing", async () => {
  standIn(`touch "${root}/stopped"`);
  writeFileSync(join(root, "before.json"), JSON.stringify([row("aaaa0003", "interactive", 13)]));
  assert.deepEqual(await StopAll.stop(), { stopped: [], still: [] });
  assert.deepEqual(calls(), []);
});

test("an agent that outlives the command is named, and a failure that stopped no one is refused with its words", async () => {
  standIn("exit 0");
  assert.deepEqual(await StopAll.stop({ goneMs: 300 }), { stopped: [], still: ["aaaa0001", "aaaa0002"] });

  standIn('echo "no daemon to stop" >&2; exit 1');
  await assert.rejects(
    StopAll.stop({ goneMs: 300 }),
    (error: unknown) => error instanceof Refusal && error.message === "no daemon to stop",
  );
});
