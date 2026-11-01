import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, openSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Sidecar } from "../lib/sidecar/paths.ts";

type Proc = { pid: number; ppid: number; args: string };

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const ADDRESS = (process.env.SIDECAR_URL ?? "http://sidecar.localhost:4747").replace(/\/$/, "");
const PORT = new URL(ADDRESS).port || "80";
const NUXT = join(ROOT, "node_modules", "nuxt", "bin", "nuxt.mjs");
const SERVER = join(ROOT, ".output", "server", "index.mjs");
const SERVER_ENV = { NITRO_HOST: "localhost", NITRO_PORT: PORT, SIDECAR_ROOT: ROOT };
const LOG = join(Sidecar.home(), "server.log");
// The manifest's name is what tells the sidecar apart from anything else that took the port.
const NAME = "Sidecar";

async function isUp(): Promise<boolean> {
  const reply = await fetch(`${ADDRESS}/manifest.webmanifest`, { signal: AbortSignal.timeout(2000) }).catch(
    () => undefined,
  );
  if (!reply?.ok) return false;
  const manifest = (await reply.json().catch(() => ({}))) as { name?: string };
  return manifest.name === NAME;
}

async function waitUntilUp(hasDied: () => boolean = () => false): Promise<boolean> {
  for (const end = Date.now() + 90_000; Date.now() < end && !hasDied(); await sleep(1000)) {
    if (await isUp()) return true;
  }
  return false;
}

function listeners(): number[] {
  const { stdout } = spawnSync("lsof", ["-nP", `-iTCP:${PORT}`, "-sTCP:LISTEN", "-t"], { encoding: "utf8" });
  return stdout.split("\n").filter(Boolean).map(Number);
}

function processes(): Proc[] {
  return execFileSync("ps", ["-A", "-o", "pid=,ppid=,args="], { encoding: "utf8" })
    .split("\n")
    .flatMap((line) => {
      const m = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line);
      return m ? [{ pid: Number(m[1]), ppid: Number(m[2]), args: m[3] ?? "" }] : [];
    });
}

const isServerProcess = ({ args }: Proc): boolean =>
  args
    .split(/\s+/)
    .slice(0, 3)
    .some((word) => /(^|\/)(pnpm|nuxt|nuxi)(\.[cm]?js)?$/.test(word));

// Climbs from the listener while the parent is still pnpm or nuxt, so a terminal's `pnpm dev` stops whole and its shell stays.
function serverTree(listener: number): number[] {
  const table = processes();
  const byPid = new Map(table.map((p) => [p.pid, p]));
  const callers = new Set<number>();
  for (let p = byPid.get(process.pid); p && p.pid > 1; p = byPid.get(p.ppid)) callers.add(p.pid);
  let top = listener;
  for (
    let parent = byPid.get(byPid.get(top)?.ppid ?? 0);
    parent && parent.pid > 1 && !callers.has(parent.pid) && isServerProcess(parent);
    parent = byPid.get(parent.ppid)
  ) {
    top = parent.pid;
  }
  const tree = [top];
  for (let i = 0; i < tree.length; i++) tree.push(...table.filter((p) => p.ppid === tree[i]).map((p) => p.pid));
  return tree.filter((pid) => !callers.has(pid));
}

function signal(pids: number[], name: NodeJS.Signals): void {
  for (const pid of pids) {
    try {
      process.kill(pid, name);
    } catch {
      continue;
    }
  }
}

function holderOf(pid: number): string {
  return spawnSync("ps", ["-o", "args=", "-p", String(pid)], { encoding: "utf8" }).stdout.trim();
}

async function status(): Promise<number> {
  const [pid] = listeners();
  if (pid && (await isUp())) {
    console.log(`up at ${ADDRESS}, pid ${pid}`);
    return 0;
  }
  if (pid) console.log(`down, and port ${PORT} is held by pid ${pid}, which is not the sidecar: ${holderOf(pid)}`);
  else console.log(`down. sidecar start brings it up at ${ADDRESS}`);
  return 1;
}

function build(): boolean {
  mkdirSync(Sidecar.home(), { recursive: true });
  const log = openSync(LOG, "w");
  console.log("building the sidecar");
  return spawnSync(process.execPath, [NUXT, "build"], { cwd: ROOT, stdio: ["ignore", log, log] }).status === 0;
}

// A server restarted from inside a conversation would otherwise publish every event as that conversation's.
const serverEnv = (): NodeJS.ProcessEnv =>
  Object.fromEntries(Object.entries(process.env).filter(([key]) => key !== "CLAUDE_CODE_SESSION_ID"));

// Detached into its own session, so it outlives this command and the terminal that ran it.
function spawnServer(): () => boolean {
  const log = openSync(LOG, "a");
  const child = spawn(process.execPath, [SERVER], {
    cwd: ROOT,
    detached: true,
    env: { ...serverEnv(), ...SERVER_ENV },
    stdio: ["ignore", log, log],
  });
  child.unref();
  let died = false;
  child.on("exit", () => (died = true));
  return () => died;
}

async function start(): Promise<number> {
  if (await isUp()) {
    console.log(`already up at ${ADDRESS}`);
    return 0;
  }
  const [pid] = listeners();
  if (pid) {
    console.error(`port ${PORT} is held by pid ${pid}, which is not the sidecar: ${holderOf(pid)}`);
    return 1;
  }
  if (!existsSync(NUXT)) {
    console.error(`nuxt is not installed in ${ROOT}; run pnpm install there first`);
    return 1;
  }
  if (!build()) {
    console.error(`the build failed; the log is ${LOG}`);
    return 1;
  }
  const hasDied = spawnServer();
  if (await waitUntilUp(hasDied)) {
    console.log(`up at ${ADDRESS}`);
    return 0;
  }
  console.error(`it did not come up; the log is ${LOG}`);
  return 1;
}

async function stop(): Promise<number> {
  const [pid] = listeners();
  if (!pid) {
    console.log("already down");
    return 0;
  }
  if (!(await isUp())) {
    console.error(`port ${PORT} is held by pid ${pid}, which is not the sidecar, so it stays: ${holderOf(pid)}`);
    return 1;
  }
  const tree = serverTree(pid);
  signal(tree, "SIGTERM");
  for (const end = Date.now() + 10_000; listeners().length && Date.now() < end;) await sleep(200);
  signal(tree, "SIGKILL");
  console.log("stopped");
  return 0;
}

const restart = async (): Promise<number> => ((await stop()) === 0 ? start() : 1);

export const Server = { address: ADDRESS, isUp, log: LOG, restart, start, status, stop };
