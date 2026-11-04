import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import * as Events from "../../../lib/sidecar/events.ts";
import type { DockTab } from "../../../shared/types/dock.ts";
import type { RunConfig } from "../../../shared/types/runs.ts";
import { DockTabs } from "./tabs.ts";

const size = { cols: 80, rows: 24 };

const until = async (done: () => boolean): Promise<void> => {
  for (let tries = 0; tries < 500 && !done(); tries++) await sleep(20);
  assert.ok(done(), "the dock did not settle");
};

const holds = (id: string): boolean => DockTabs.list().some((one) => one.id === id);

// pgrep sees every process on the machine, so the sleep length carries this test run's pid to leave another run's sleeps out.
const lingering = (seconds: number): string => `${seconds}.${process.pid}`;
const strays = (sleeping: string): string =>
  spawnSync("pgrep", ["-f", `sleep ${sleeping}$`])
    .stdout.toString()
    .trim();

describe("DockTabs", () => {
  const root = mkdtempSync(join(tmpdir(), "dock-"));
  let stubborn = "";
  const config = (command: string): RunConfig => ({
    id: command,
    name: command,
    command,
    shown: command,
    folder: root,
    source: "package.json",
  });

  // macOS can hold the first exec of a new script for 3 seconds, so that wait lands here rather than in a test's budget.
  const fakeClaude = (name: string, attaching: string): string => {
    const path = join(root, name);
    writeFileSync(path, `#!/bin/sh\n[ "$1" = attach ] || exit 0\n${attaching}\n`, { mode: 0o755 });
    execFileSync(path);
    return path;
  };

  before(() => {
    process.env.CLAUDE_CONFIG_DIR = join(root, "config");
    process.env.SHELL = "/bin/sh";
    const reads = `trap 'exit 0' TSTP; printf 'Attaching\\n'; while IFS= read -r line; do printf 'typed:%s\\n' "$line"; done`;
    process.env.CLAUDE_BIN = fakeClaude("claude", reads);
    stubborn = fakeClaude("claude-stubborn", `trap '' TSTP\nprintf 'Attaching\\n'\nsleep 30`);
  });

  after(() => {
    delete process.env.CLAUDE_CONFIG_DIR;
    delete process.env.CLAUDE_BIN;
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

  it("runs a script line by line in its folder and keeps its tab with the status", async () => {
    const { id } = await DockTabs.run({ project: "acme", config: config("echo first\npwd"), ...size });
    let seen = "";
    DockTabs.join(id, { send: (data) => (seen += data), close: () => {} });
    await until(() => DockTabs.list().find((one) => one.id === id)?.status === "passed");
    assert.ok(seen.indexOf("first") < seen.indexOf(root), "each line ran in order, in the folder");
    assert.ok(await DockTabs.close(id));
  });

  it("types a command into a conversation's attach, and into the one it already holds", async () => {
    const { id } = DockTabs.session({ project: "acme", key: "abcdef01", typed: "/login", ...size });
    let seen = "";
    DockTabs.join(id, { send: (data) => (seen += data), close: () => {} });
    await until(() => seen.includes("typed:/login"));
    assert.equal(DockTabs.session({ project: "acme", key: "abcdef01", typed: "/logout", ...size }).id, id);
    await until(() => seen.includes("typed:/logout"));
    assert.ok(seen.indexOf("Attaching") < seen.indexOf("typed:/login"), "the line went in after the attach drew");
    assert.ok(await DockTabs.close(id));
  });

  it("types nothing while the conversation waits on a question or a permission", async () => {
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
    assert.ok(await DockTabs.close(id));
  });

  it("attaches an automatic tab without typing, and a command's ask makes it stay", async () => {
    const tab = DockTabs.session({ project: "acme", key: "abcdef03", window: "one", ...size });
    assert.equal(tab.window, "one");
    const heard = Events.read(0)
      .events.filter((one) => one.topic === "dock.changed")
      .at(-1)?.data as { tabs: DockTab[] };
    assert.equal(heard.tabs.find((one) => one.id === tab.id)?.window, "one", "the page learns it from this event");
    let seen = "";
    DockTabs.join(tab.id, { send: (data) => (seen += data), close: () => {} });
    await until(() => seen.includes("Attaching"));
    await sleep(400);
    assert.ok(!seen.includes("typed:"), "an Enter would have answered a waiting dialog");
    assert.equal(DockTabs.session({ project: "acme", key: "abcdef03", window: "two", ...size }).window, "one");
    assert.equal(DockTabs.session({ project: "acme", key: "abcdef03", ...size }).window, undefined);
    assert.equal(DockTabs.session({ project: "acme", key: "abcdef03", window: "one", ...size }).window, undefined);
    assert.ok(await DockTabs.close(tab.id));
  });

  it("drops a detaching tab from the list at once, so the same conversation attaches anew", async () => {
    process.env.CLAUDE_BIN = stubborn;
    const first = DockTabs.session({ project: "acme", key: "abcdef04", window: "one", ...size });
    let seen = "";
    DockTabs.join(first.id, { send: (data) => (seen += data), close: () => {} });
    await until(() => seen.includes("Attaching"));
    const closing = DockTabs.close(first.id);
    assert.ok(!holds(first.id));
    const again = DockTabs.session({ project: "acme", key: "abcdef04", window: "one", ...size });
    assert.notEqual(again.id, first.id);
    assert.ok(await DockTabs.close(first.id), "a second close of a leaving tab is not an error");
    await closing;
    await DockTabs.close(again.id);
  });

  it("says on the screen that a run finished and hides the cursor, for a viewer there and one that joins later", async () => {
    const { id } = await DockTabs.run({ project: "acme", config: config("echo done; exit 3"), ...size });
    let there = "";
    DockTabs.join(id, { send: (data) => (there += data), close: () => {} });
    await until(() => DockTabs.list().find((one) => one.id === id)?.status === "failed");
    let later = "";
    DockTabs.join(id, { send: (data) => (later += data), close: () => {} });
    for (const seen of [there, later]) {
      assert.match(seen, /Process finished with exit code 3/);
      assert.match(seen, /\x1b\[\?25l[^\x1b]*$/, "the cursor stays hidden");
    }
    const { failing } = DockTabs.list().find((one) => one.id === id) ?? {};
    assert.deepEqual(failing, ["done"], "the closing line is not a failing line");
    assert.ok(await DockTabs.close(id));
  });

  it("fails a run a signal killed, which node-pty reports with exit code 0", async () => {
    const { id } = await DockTabs.run({ project: "acme", config: config("kill -9 $$"), ...size });
    let seen = "";
    DockTabs.join(id, { send: (data) => (seen += data), close: () => {} });
    await until(() => DockTabs.list().find((one) => one.id === id)?.status !== "running");
    assert.equal(DockTabs.list().find((one) => one.id === id)?.status, "failed");
    assert.match(seen, /Process finished with signal 9/);
    assert.ok(await DockTabs.close(id));
  });

  it("shows the cursor again on a rerun, which keeps the finished run's viewers", async () => {
    const opening = { project: "acme", config: config("echo again"), ...size };
    const { id } = await DockTabs.run(opening);
    let seen = "";
    DockTabs.join(id, { send: (data) => (seen += data), close: () => {} });
    await until(() => seen.includes("Process finished"));
    seen = "";
    await DockTabs.run(opening);
    await until(() => seen.includes("Process finished"));
    assert.ok(seen.startsWith("\x1bc\x1b[?25h"), "the rerun clears the screen and brings the cursor back");
    assert.ok(await DockTabs.close(id));
  });

  it("stops a run that ignores every polite signal, with nothing left on its terminal", async () => {
    const sleeping = lingering(3171);
    const { id } = await DockTabs.run({
      project: "acme",
      config: config(`trap '' INT TERM HUP; (sleep ${sleeping} &); echo up; sleep ${sleeping}`),
      ...size,
    });
    let seen = "";
    DockTabs.join(id, { send: (data) => (seen += data), close: () => {} });
    await until(() => seen.includes("up"));
    assert.ok(strays(sleeping), "the run is alive");
    assert.ok(await DockTabs.stop(id));
    await until(() => DockTabs.list().find((one) => one.id === id)?.status === "stopped");
    assert.equal(strays(sleeping), "", "the foreground and the background child are both gone");
    assert.ok(await DockTabs.close(id));
  });

  it("keeps a failed run's lines out of the event log, because a prompt can echo a pasted secret", async () => {
    const { id } = await DockTabs.run({
      project: "acme",
      config: config("printf 'pasted%s\\n' -secret; exit 1"),
      ...size,
    });
    await until(() => DockTabs.list().find((one) => one.id === id)?.status === "failed");
    assert.deepEqual(DockTabs.list().find((one) => one.id === id)?.failing, ["pasted-secret"]);
    assert.ok(!readFileSync(Events.logFile(), "utf8").includes("pasted-secret"));
    assert.ok(await DockTabs.close(id));
  });

  describe("a row", () => {
    const opened = (argv: [string, ...string[]], env?: Record<string, string>) => {
      const seen = {
        output: "",
        inputs: [] as string[],
        outputAtInput: "",
        sizes: [] as object[],
        ending: undefined as object | undefined,
      };
      const id = DockTabs.row({
        key: "rowkey01",
        argv,
        env,
        folder: root,
        ...size,
        onOutput: (data) => (seen.output += data),
        onInput: (data) => {
          seen.inputs.push(data);
          seen.outputAtInput = seen.output;
        },
        onResize: (next) => seen.sizes.push(next),
        onExit: (ending) => (seen.ending = ending),
      });
      return { id, seen };
    };

    it("stays out of the dock and the log, and calls every hook", async () => {
      const before = readFileSync(Events.logFile(), "utf8").length;
      const { id, seen } = opened(["/bin/sh", "-c", `echo up; read line; echo "got:$line $ROW_ENV"; exit 3`], {
        ROW_ENV: "row-env",
      });
      assert.ok(!holds(id), "the dock does not list it");
      await until(() => seen.output.includes("up"));

      DockTabs.resize(id, { cols: 100, rows: 40 });
      assert.deepEqual(seen.sizes, [{ cols: 100, rows: 40 }]);

      DockTabs.write(id, "typed\r");
      assert.deepEqual(seen.inputs, ["typed\r"]);
      assert.ok(!seen.outputAtInput.includes("typed"), "the hook runs before the terminal can echo");
      await until(() => !!seen.ending);
      assert.ok(seen.output.includes("got:typed row-env"), seen.output);
      assert.equal((seen.ending as { exitCode: number }).exitCode, 3);

      let joined = "";
      assert.ok(DockTabs.join(id, { send: (data) => (joined += data), close: () => {} }), "a viewer joins by id");
      assert.ok(
        joined.includes("got:typed") && !joined.includes("Process finished"),
        "the backlog replays, with no closing line",
      );

      DockTabs.write(id, "late\r");
      assert.equal(seen.inputs.length, 1, "a write after the end is dropped");

      assert.ok(await DockTabs.close(id));
      assert.equal(DockTabs.join(id, { send: () => {}, close: () => {} }), false);
      const added = readFileSync(Events.logFile(), "utf8").slice(before);
      assert.ok(!added.includes("rowkey01") && !added.includes(id), "nothing about it reached the log");
    });

    it("stops by id, and closing a running one ends it and still calls onExit", async () => {
      const sleeping = lingering(3175);
      const stopped = opened(["/bin/sh", "-c", `trap '' INT TERM HUP; echo up; sleep ${sleeping}`]);
      await until(() => stopped.seen.output.includes("up"));
      assert.ok(await DockTabs.stop(stopped.id));
      await until(() => !!stopped.seen.ending);
      assert.ok(await DockTabs.close(stopped.id));

      const closed = opened(["/bin/sh", "-c", `echo up; sleep ${sleeping}`]);
      await until(() => closed.seen.output.includes("up"));
      assert.ok(await DockTabs.close(closed.id));
      await until(() => !!closed.seen.ending);
      assert.equal(strays(sleeping), "");
    });
  });

  it("lets a finished run just leave, and refuses a tab it does not hold", async () => {
    const { id } = await DockTabs.run({ project: "acme", config: config("true"), ...size });
    await until(() => DockTabs.list().find((one) => one.id === id)?.status === "passed");
    assert.ok(await DockTabs.close(id));
    assert.ok(!holds(id));
    assert.equal(await DockTabs.close(id), false);
  });
});
