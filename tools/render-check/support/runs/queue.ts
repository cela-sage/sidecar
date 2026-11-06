import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { loadavg } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { Leftovers } from "./leftovers.ts";

const TURNS = 4;
const IDENTITY_MS = 5_000;
const TELL_MS = 60_000;
const PREFIX = "render queue:";
const HELD_KEY = "SIDECAR_RENDER_QUEUE_HELD";

// The turn count is in the folder name, so raising it never meets turn files made for another count.
const folder = (): string =>
  process.env.SIDECAR_RENDER_QUEUE || `/tmp/sidecar-render-queue-${process.getuid?.() ?? 0}-${TURNS}`;

const limit = (): number => Number(process.env.SIDECAR_RENDER_LOAD_LIMIT ?? 30);

const load = (): number => loadavg()[0] ?? 0;

const calm = (): boolean => load() <= limit();

// Empty when ps cannot run or the process is gone, and neither proves that a pid was reused.
const startedAt = (pid: number): string => {
  const listed = spawnSync("ps", ["-o", "lstart=", "-p", String(pid)], { encoding: "utf8" });
  return listed.error ? "" : listed.stdout.replace(/\s+/g, " ").trim();
};

const isGone = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return false;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "ESRCH";
  }
};

const prepare = (dir: string): void => {
  try {
    readdirSync(join(dir, "free"));
    return;
  } catch {}
  const stage = mkdtempSync(`${dir}.stage-`);
  mkdirSync(join(stage, "free"));
  mkdirSync(join(stage, "held"));
  for (let turn = 0; turn < TURNS; turn++) writeFileSync(join(stage, "free", `turn-${turn}`), "");
  try {
    renameSync(stage, dir);
  } catch {
    rmSync(stage, { recursive: true, force: true });
  }
};

// A holder's file name carries its pid and start time, so a reaper can never move a live holder's turn.
const grab = (dir: string, me: string): { from: string; to: string } | undefined => {
  for (const turn of readdirSync(join(dir, "free")).sort()) {
    const from = join(dir, "held", `${turn}~${me}`);
    const to = join(dir, "free", turn);
    try {
      renameSync(to, from);
      return { from, to };
    } catch {}
  }
};

const reap = (dir: string, checkIdentity: boolean): void => {
  for (const name of readdirSync(join(dir, "held"))) {
    const [turn = "", pid = "", started = ""] = name.split("~");
    const now = checkIdentity ? startedAt(Number(pid)) : "";
    if (isGone(Number(pid)) || (!!now && now !== decodeURIComponent(started))) {
      try {
        renameSync(join(dir, "held", name), join(dir, "free", turn));
      } catch {}
    }
  }
};

const holders = (dir: string): string =>
  readdirSync(join(dir, "held"))
    .map((name) => {
      const pid = name.split("~")[1] ?? "";
      const command = spawnSync("ps", ["-o", "command=", "-p", pid], { encoding: "utf8" }).stdout;
      return `${/render-check\/(?:[\w.-]+\/)*([\w.-]+)/.exec(command)?.[1] ?? "a process"} (pid ${pid})`;
    })
    .join(", ");

let users = 0;
let turn: Promise<void> | undefined;
let giveBack = (): void => {};

const wait = async (): Promise<void> => {
  const dir = folder();
  prepare(dir);
  const started = startedAt(process.pid);
  if (!started) throw new Error("ps could not read this process, so the render queue cannot name its turn");
  const me = `${process.pid}~${encodeURIComponent(started)}`;
  const began = Date.now();
  let [nextIdentity, nextTell] = [0, 0];
  let held = calm() ? grab(dir, me) : undefined;
  while (!held) {
    const now = Date.now();
    reap(dir, now >= nextIdentity);
    if (now >= nextIdentity) nextIdentity = now + IDENTITY_MS;
    held = calm() ? grab(dir, me) : undefined;
    if (held) break;
    if (now >= nextTell) {
      nextTell = now + TELL_MS;
      const reason = calm()
        ? `all ${TURNS} are taken by ${holders(dir)}`
        : `the one minute load is ${Math.round(load())}, above ${limit()}`;
      console.log(`${PREFIX} waiting for a turn, ${reason}`);
    }
    await sleep(200 + Math.random() * 200);
  }
  if (nextTell) console.log(`${PREFIX} running now, after waiting ${Math.round((Date.now() - began) / 1000)} s`);
  const { from, to } = held;
  const forget = Leftovers.guard(() => giveBack());
  giveBack = () => {
    forget();
    turn = undefined;
    giveBack = () => {};
    try {
      renameSync(from, to);
    } catch {}
  };
};

// Every server in this process shares one turn, given back when the last closes or the process ends.
const take = async (): Promise<() => void> => {
  if (process.env[HELD_KEY]) return () => {};
  users += 1;
  try {
    turn ??= wait();
    await turn;
  } catch (error) {
    users -= 1;
    turn = undefined;
    throw error;
  }
  let returned = false;
  return () => {
    if (returned) return;
    returned = true;
    users -= 1;
    if (!users) giveBack();
  };
};

export const RenderQueue = { heldKey: HELD_KEY, turns: TURNS, take };
