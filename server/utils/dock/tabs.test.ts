import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import * as Events from "../../../lib/sidecar/events.ts";
import type { DockTab } from "../../../shared/types/dock.ts";
import type { RunConfig } from "../../../shared/types/runs.ts";
import { RunConfigs } from "../runs/configs.ts";
import { DockTabs } from "./tabs.ts";

const size = { cols: 80, rows: 24 };

const until = async (done: () => boolean): Promise<void> => {
  for (let tries = 0; tries < 150 && !done(); tries++) await sleep(20);
  assert.ok(done(), "the dock did not settle");
};

const holds = (id: string): boolean => DockTabs.list().some((one) => one.id === id);

describe("DockTabs", () => {
  const root = mkdtempSync(join(tmpdir(), "dock-"));
  const config = (command: string): RunConfig => ({
    id: command,
    name: command,
    command,
    shown: command,
    folder: root,
    source: "package.json",
  });

  before(() => {
    process.env.CLAUDE_CONFIG_DIR = join(root, "config");
    process.env.SHELL = "/bin/sh";
  });

  after(() => {
    delete process.env.CLAUDE_CONFIG_DIR;
    rmSync(root, { recursive: true, force: true });
  });

  it("ends a shell and takes its tab with it", async () => {
    const { id } = DockTabs.shell({ project: "acme", folder: root, ...size });
    assert.ok(await DockTabs.close(id));
    await until(() => !holds(id));
  });

  it("interrupts a run that is still running before its tab leaves", async () => {
    const { id } = await DockTabs.run({ project: "acme", config: config("echo up; sleep 30"), ...size });
    let seen = "";
    DockTabs.join(id, { send: (data) => (seen += data), close: () => {} });
    await until(() => seen.includes("up"));
    const started = Date.now();
    assert.ok(await DockTabs.close(id));
    assert.ok(!holds(id));
    assert.ok(Date.now() - started < 2000, "Ctrl+C ended it, not the kill that follows three seconds later");
  });

  it("runs an ad-hoc script line by line in its folder and keeps its tab with the status", async () => {
    const { id, title } = await DockTabs.run({
      project: "acme",
      config: RunConfigs.adhoc({ command: "echo first\npwd", folder: root }),
      ...size,
    });
    let seen = "";
    DockTabs.join(id, { send: (data) => (seen += data), close: () => {} });
    await until(() => DockTabs.list().find((one) => one.id === id)?.status === "passed");
    assert.equal(title, "echo first");
    assert.ok(seen.indexOf("first") < seen.indexOf(root), "each line ran in order, in the folder");
    assert.ok(await DockTabs.close(id));
  });

  it("types a command into a conversation's attach, and into the one it already holds", async () => {
    const fake = join(root, "claude");
    const reads = `trap 'exit 0' TSTP; printf 'Attaching\\n'; while IFS= read -r line; do printf 'typed:%s\\n' "$line"; done`;
    writeFileSync(fake, `#!/bin/sh\n${reads}\n`, { mode: 0o755 });
    process.env.CLAUDE_BIN = fake;
    const { id } = DockTabs.session({ project: "acme", key: "abcdef01", typed: "/login", ...size });
    let seen = "";
    DockTabs.join(id, { send: (data) => (seen += data), close: () => {} });
    await until(() => seen.includes("typed:/login"));
    assert.equal(DockTabs.session({ project: "acme", key: "abcdef01", typed: "/logout", ...size }).id, id);
    await until(() => seen.includes("typed:/logout"));
    assert.ok(seen.indexOf("Attaching") < seen.indexOf("typed:/login"), "the line went in after the attach drew");
    delete process.env.CLAUDE_BIN;
    assert.ok(await DockTabs.close(id));
  });

  it("types nothing while the conversation waits on a question or a permission", async () => {
    const fake = join(root, "claude");
    const reads = `trap 'exit 0' TSTP; printf 'Attaching\\n'; while IFS= read -r line; do printf 'typed:%s\\n' "$line"; done`;
    writeFileSync(fake, `#!/bin/sh\n${reads}\n`, { mode: 0o755 });
    process.env.CLAUDE_BIN = fake;
    const sessions = join(root, "config", "sessions");
    const entry = (status: string): void =>
      writeFileSync(
        join(sessions, `${process.pid}.json`),
        JSON.stringify({ pid: process.pid, sessionId: "abcdef02-0000-4000-8000-000000000000", status, updatedAt: 1 }),
      );
    mkdirSync(sessions, { recursive: true });
    entry("waiting");
    const { id } = DockTabs.session({ project: "acme", key: "abcdef02", typed: "/login", ...size });
    let seen = "";
    DockTabs.join(id, { send: (data) => (seen += data), close: () => {} });
    await until(() => seen.includes("Attaching"));
    await sleep(800);
    assert.ok(!seen.includes("typed:"), "an Enter would have answered the dialog");
    entry("idle");
    DockTabs.session({ project: "acme", key: "abcdef02", typed: "/status", ...size });
    await until(() => seen.includes("typed:/status"));
    assert.ok(!seen.includes("typed:/login"));
    delete process.env.CLAUDE_BIN;
    assert.ok(await DockTabs.close(id));
  });

  it("attaches an automatic tab without typing, and a command's ask makes it stay", async () => {
    const fake = join(root, "claude");
    const reads = `trap 'exit 0' TSTP; printf 'Attaching\\n'; while IFS= read -r line; do printf 'typed:%s\\n' "$line"; done`;
    writeFileSync(fake, `#!/bin/sh\n${reads}\n`, { mode: 0o755 });
    process.env.CLAUDE_BIN = fake;
    const tab = DockTabs.session({ project: "acme", key: "abcdef03", automatic: true, ...size });
    assert.equal(tab.automatic, true);
    const heard = Events.read(0).events.filter((one) => one.topic === "dock.changed").at(-1)?.data as { tabs: DockTab[] };
    assert.equal(heard.tabs.find((one) => one.id === tab.id)?.automatic, true, "the page learns it from this event");
    let seen = "";
    DockTabs.join(tab.id, { send: (data) => (seen += data), close: () => {} });
    await until(() => seen.includes("Attaching"));
    await sleep(400);
    assert.ok(!seen.includes("typed:"), "an Enter would have answered a waiting dialog");
    assert.equal(DockTabs.session({ project: "acme", key: "abcdef03", automatic: true, ...size }).automatic, true);
    assert.equal(DockTabs.session({ project: "acme", key: "abcdef03", ...size }).automatic, undefined);
    assert.equal(DockTabs.session({ project: "acme", key: "abcdef03", automatic: true, ...size }).automatic, undefined);
    delete process.env.CLAUDE_BIN;
    assert.ok(await DockTabs.close(tab.id));
  });

  it("drops a detaching tab from the list at once, so the same conversation attaches anew", async () => {
    const fake = join(root, "claude");
    writeFileSync(fake, `#!/bin/sh\ntrap '' TSTP\nprintf 'Attaching\\n'\nsleep 30\n`, { mode: 0o755 });
    process.env.CLAUDE_BIN = fake;
    const first = DockTabs.session({ project: "acme", key: "abcdef04", automatic: true, ...size });
    let seen = "";
    DockTabs.join(first.id, { send: (data) => (seen += data), close: () => {} });
    await until(() => seen.includes("Attaching"));
    const closing = DockTabs.close(first.id);
    assert.ok(!holds(first.id));
    const again = DockTabs.session({ project: "acme", key: "abcdef04", automatic: true, ...size });
    assert.notEqual(again.id, first.id);
    assert.ok(await DockTabs.close(first.id), "a second close of a leaving tab is not an error");
    await closing;
    delete process.env.CLAUDE_BIN;
    await DockTabs.close(again.id);
  });

  it("lets a finished run just leave, and refuses a tab it does not hold", async () => {
    const { id } = await DockTabs.run({ project: "acme", config: config("true"), ...size });
    await until(() => DockTabs.list().find((one) => one.id === id)?.status === "passed");
    assert.ok(await DockTabs.close(id));
    assert.ok(!holds(id));
    assert.equal(await DockTabs.close(id), false);
  });
});
