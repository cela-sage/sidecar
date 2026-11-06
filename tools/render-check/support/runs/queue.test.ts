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
const turns = RenderQueue.turns;

const PROBE = `
import { appendFileSync, existsSync } from "node:fs";
import { RenderQueue } from ${JSON.stringify(QUEUE)};
setTimeout(() => process.exit(3), 60_000);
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

const probes: Probe[] = [];

const stopAll = (): void => {
  for (const { child, over } of probes) if (!over) child.kill("SIGKILL");
};

process.once("exit", stopAll);

const launch = (env: Record<string, string> = {}): Probe => {
  const child = spawn(process.execPath, ["--experimental-strip-types", "--input-type=module", "-e", PROBE], {
    env: {
      ...process.env,
      ...{ SIDECAR_RENDER_QUEUE: folder, SIDECAR_RENDER_LOAD_LIMIT: "100000", PROBE_LOG: log, PROBE_ROOT: root },
      ...env,
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const probe: Probe = { child, said: "", over: false, ended: new Promise((done) => child.once("exit", () => done())) };
  void probe.ended.then(() => void (probe.over = true));
  child.stdout?.on("data", (chunk: Buffer) => void (probe.said += chunk.toString()));
  probes.push(probe);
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

const inFolder = (name: "free" | "held"): string[] => readdirSync(join(folder, name)).sort();

after(() => {
  stopAll();
  rmSync(root, { recursive: true, force: true });
});

test("render checks run in turns, the rest wait and say so, and a stopped or killed holder frees its turn", async () => {
  const [stopped, killed, ...others] = Array.from({ length: turns }, () => launch());
  await until(() => started().length === turns, "the checks take every turn");

  stopped?.child.kill("SIGTERM");
  await stopped?.ended;
  assert.equal(inFolder("free").length, 1, "a check that is stopped hands its turn back itself");
  assert.equal(inFolder("held").length, turns - 1);

  const rest = [launch(), launch(), launch()];
  const waiting = (): Probe[] => rest.filter(({ said }) => said.includes("render queue: waiting for a turn"));
  await until(() => started().length === turns + 1 && waiting().length === 2, "one more runs and two say they wait");
  await sleep(1000);
  assert.equal(started().length, turns + 1, "no check runs beyond the turns");
  for (const { said } of waiting())
    assert.match(said, new RegExp(`\\(pid ${killed?.child.pid}\\)`), "it names who holds");

  killed?.child.kill("SIGKILL");
  await until(() => started().length === turns + 2, "a check that is killed does not block the queue");
  await sleep(500);
  assert.equal(started().length, turns + 2, "its turn went to one check, not two");

  release(others[0]?.child.pid ?? 0);
  await until(() => started().length === turns + 3, "a check that finishes gives its turn to the last one");

  for (const { child, over } of [...others, ...rest]) if (child.pid && !over) release(child.pid);
  await Promise.all([stopped, killed, ...others, ...rest].map((probe) => probe?.ended));

  assert.equal(
    rest.filter(({ said }) => said.includes("render queue: running now, after waiting")).length,
    2,
    "each of the two that waited says when its turn came",
  );
  assert.deepEqual(
    inFolder("free"),
    Array.from({ length: turns }, (_, turn) => `turn-${turn}`),
    "every turn is back",
  );
  assert.deepEqual(inFolder("held"), [], "nothing is held");
});

test("a run whose parent check holds the turn starts at once and takes none", async () => {
  const before = started().length;
  const holders = Array.from({ length: turns }, () => launch());
  await until(() => started().length === before + turns, "the checks take every turn");

  const child = launch({ [RenderQueue.heldKey]: "1" });
  await until(() => started().length === before + turns + 1, "one more starts while every turn is held");
  assert.equal(child.said, "", "and it never waits");

  for (const { child: one } of [...holders, child]) if (one.pid) release(one.pid);
  await Promise.all([...holders, child].map(({ ended }) => ended));
  assert.equal(inFolder("free").length, turns, "it left every turn where it was");
});

test("a check waits while the one minute load is above the limit, though every turn is free", async () => {
  const before = started().length;
  const braked = launch({ SIDECAR_RENDER_LOAD_LIMIT: "0" });
  await until(() => braked.said.includes("render queue: waiting for a turn, the one minute load is"), "it says why");
  await sleep(1000);
  assert.equal(started().length, before, "it takes no turn");
  assert.deepEqual(inFolder("held"), [], "and holds none");

  braked.child.kill("SIGKILL");
  await braked.ended;
  assert.equal(inFolder("free").length, turns, "every turn is still free");
});
