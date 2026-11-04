import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { liveSessions } from "./index.ts";
import { refreshJobs } from "./jobs.ts";

const root = mkdtempSync(join(tmpdir(), "job-on-disk-"));
const config = join(root, "config");
const ID = "abcdef12-1111-2222-3333-444444444444";
const KEY = "abcdef12";
const was = { config: process.env.CLAUDE_CONFIG_DIR, bin: process.env.CLAUDE_BIN };

const startingNow = ({ job }: { job: boolean }): void => {
  mkdirSync(join(config, "sessions"), { recursive: true });
  writeFileSync(
    join(config, "sessions", `${process.pid}.json`),
    JSON.stringify({
      pid: process.pid,
      sessionId: ID,
      cwd: root,
      name: "Just started",
      status: "idle",
      updatedAt: Date.now(),
    }),
  );
  if (!job) return;
  mkdirSync(join(config, "jobs", KEY), { recursive: true });
  writeFileSync(
    join(config, "jobs", KEY, "state.json"),
    JSON.stringify({ sessionId: ID, name: "Just started", cwd: root, state: "working" }),
  );
};

const front = () => liveSessions({ scope: "live" }).find((one) => one.key === KEY);

before(async () => {
  const bin = join(root, "claude");
  writeFileSync(bin, "#!/bin/sh\necho '[]'\n", { mode: 0o755 });
  execFileSync(bin);
  process.env.CLAUDE_CONFIG_DIR = config;
  process.env.CLAUDE_BIN = bin;
  await refreshJobs();
});

after(() => {
  rmSync(root, { recursive: true, force: true });
  if (was.config) process.env.CLAUDE_CONFIG_DIR = was.config;
  else delete process.env.CLAUDE_CONFIG_DIR;
  if (was.bin) process.env.CLAUDE_BIN = was.bin;
  else delete process.env.CLAUDE_BIN;
});

test("a live session with no job on disk stays archived, because it runs in a terminal", () => {
  startingNow({ job: false });
  assert.equal(front()?.archived, true);
});

test("a job that started since the last read has its job at once, so the dock can attach it", () => {
  startingNow({ job: true });
  const session = front();
  assert.equal(session?.archived, undefined);
  assert.equal(session?.presence, "online");
  assert.equal(session?.lane?.derived, true);
});
