import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { RenderQueue } from "./queue.ts";

const QUEUE = join(dirname(fileURLToPath(import.meta.url)), "queue.ts");
const root = mkdtempSync(join(tmpdir(), "render-queue-"));
const folder = join(root, "queue");
const log = join(root, "log");

const PROBE = `
import { appendFileSync, existsSync } from "node:fs";
import { RenderQueue } from ${JSON.stringify(QUEUE)};
const turns = await Promise.all([RenderQueue.take(), RenderQueue.take()]);
appendFileSync(process.env.PROBE_LOG, "start " + process.pid + "\\n");
while (!existsSync(process.env.PROBE_ROOT + "/release-" + process.pid)) await new Promise((done) => setTimeout(done, 20));
for (const leave of turns) leave();
`;

interface Probe {
  child: ChildProcess;
  said: string;
  over: boolean;
  ended: Promise<void>;
}

const launch = (env: Record<string, string> = {}): Probe => {
  const child = spawn(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e", PROBE], {
    env: { ...process.env, SIDECAR_RENDER_QUEUE: folder, PROBE_LOG: log, PROBE_ROOT: root, ...env },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const probe: Probe = { child, said: "", over: false, ended: new Promise((done) => child.once("exit", () => done())) };
  void probe.ended.then(() => void (probe.over = true));
  child.stdout?.on("data", (chunk: Buffer) => void (probe.said += chunk.toString()));
  return probe;
};

const started = (): number[] =>
  existsSync(log)
    ? readFileSync(log, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((line) => Number(line.split(" ")[1]))
    : [];

const until = async (done: () => boolean, what: string): Promise<void> => {
  for (const end = Date.now() + 30_000; Date.now() < end && !done(); await sleep(50));
  assert.ok(done(), what);
};

const release = (pid: number): void => writeFileSync(join(root, `release-${pid}`), "");

after(() => rmSync(root, { recursive: true, force: true }));

test("two render checks run at once, the rest wait and say so, and a stopped or killed holder frees its turn", async () => {
  const [stopped, killed] = [launch(), launch()];
  await until(() => started().length === 2, "two checks take the two turns");

  stopped.child.kill("SIGTERM");
  await stopped.ended;
  assert.equal(readdirSync(join(folder, "free")).length, 1, "a check that is stopped hands its turn back itself");
  assert.equal(readdirSync(join(folder, "held")).length, 1);

  const rest = [launch(), launch(), launch()];
  const waiting = (): Probe[] => rest.filter(({ said }) => said.includes("render queue: waiting for a turn"));
  await until(() => started().length === 3 && waiting().length === 2, "one more runs and the last two say they wait");
  await sleep(1000);
  assert.equal(started().length, 3, "no check runs beyond the two turns");
  for (const { said } of waiting())
    assert.match(said, new RegExp(`\\(pid ${killed.child.pid}\\)`), "it names who holds");

  killed.child.kill("SIGKILL");
  await until(() => started().length === 4, "a check that is killed does not block the queue");
  await sleep(500);
  assert.equal(started().length, 4, "its turn went to one check, not two");

  release(started()[2] ?? 0);
  await until(() => started().length === 5, "a check that finishes gives its turn to the last one");

  for (const { child, over } of rest) if (child.pid && !over) release(child.pid);
  await Promise.all(rest.map(({ ended }) => ended));

  assert.equal(
    rest.filter(({ said }) => said.includes("render queue: running now, after waiting")).length,
    2,
    "each of the two that waited says when its turn came",
  );
  assert.deepEqual(readdirSync(join(folder, "free")).sort(), ["turn-0", "turn-1"], "both turns are back");
  assert.deepEqual(readdirSync(join(folder, "held")), [], "nothing is held");
});

test("a run whose parent check holds the turn starts at once and takes none", async () => {
  const before = started().length;
  const holders = [launch(), launch()];
  await until(() => started().length === before + 2, "two checks take the two turns");

  const child = launch({ [RenderQueue.heldKey]: "1" });
  await until(() => started().length === before + 3, "a third starts while both turns are held");
  assert.equal(child.said, "", "and it never waits");

  for (const { child: one } of [...holders, child]) if (one.pid) release(one.pid);
  await Promise.all([...holders, child].map(({ ended }) => ended));
  assert.equal(readdirSync(join(folder, "free")).length, 2, "it left both turns where they were");
});
