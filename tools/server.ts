import z from "zod";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, openSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Desktop } from "../lib/sidecar/desktop.ts";
import { LaunchAgent, type LaunchJob } from "../lib/sidecar/launch-agent.ts";
import { Lock } from "../lib/sidecar/lock.ts";
import { Sidecar } from "../lib/sidecar/paths.ts";
import { Projects } from "../lib/sidecar/projects.ts";
import { Runtime } from "../lib/sidecar/runtime.ts";

type Proc = { pid: number; ppid: number; args: string };

// A name under .localhost resolves only through the system resolver, which a shell that outlived its login cannot reach, and it always means this machine.
const loopbackOf = (address: string): string => {
  const url = new URL(address);
  if (url.hostname.endsWith(".localhost")) url.hostname = "localhost";
  return url.origin;
};

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const ADDRESS = (process.env.SIDECAR_URL ?? "http://sidecar.localhost:4747").replace(/\/$/, "");
const PORT = new URL(ADDRESS).port || "80";
const LOOPBACK = loopbackOf(ADDRESS);
const NUXT = join(ROOT, "node_modules", "nuxt", "bin", "nuxt.mjs");
const OUTPUT = join(ROOT, ".output");
const NEXT = join(ROOT, ".output-next");
const OLD = join(ROOT, ".output-old");
const SERVER = join(OUTPUT, "server", "index.mjs");
const SERVER_ENV = { NITRO_HOST: "localhost", NITRO_PORT: PORT, SIDECAR_ROOT: ROOT };
const LOG = join(Sidecar.home(), "server.log");
const BUILD_LOG = join(Sidecar.home(), "build.log");
const HELD = join(Sidecar.home(), "server.held");
// The manifest's name is what tells the sidecar apart from anything else that took the port.
const NAME = "Sidecar";
const OUTSIDE = `this shell runs outside your login session, where launchd answers nothing, so only your own terminal can hand the sidecar to it: run ${ROOT}/bin/sidecar start there once`;
const PACKAGED_NODE = join(ROOT, "node");
const isPackage = existsSync(PACKAGED_NODE);

interface Runtime {
  program: string[];
  env: Record<string, string>;
}

// The login shell gives the server the user's PATH, and the app's own binary runs it as Node.
const runtimeOf = (): Runtime => {
  if (isPackage) return { program: [PACKAGED_NODE, SERVER], env: {} };
  const app = Desktop.app();
  const launcher = Desktop.launcher.program(app);
  if (existsSync(launcher)) return { program: [launcher, Desktop.binary(app), SERVER], env: { ELECTRON_RUN_AS_NODE: "1" } };
  const shell = process.env.SHELL || "/bin/zsh";
  return { program: [shell, "-ilc", 'exec "$@"', "sidecar", "node", SERVER], env: {} };
};

const job = (): LaunchJob => {
  const passed = ["CLAUDE_CONFIG_DIR", "CLAUDE_BIN", "SIDECAR_PYTHON", "NOTES_ARTIFACTS"];
  const env = Object.fromEntries(passed.flatMap((key) => (process.env[key] ? [[key, process.env[key]]] : [])));
  const runtime = runtimeOf();
  return { program: runtime.program, root: ROOT, env: { ...env, ...runtime.env, ...SERVER_ENV }, log: LOG, held: HELD };
};

const hold = (): void => {
  mkdirSync(Sidecar.home(), { recursive: true });
  writeFileSync(HELD, "");
};

const release = (): void => rmSync(HELD, { force: true });

const canHandOff = (): boolean => LaunchAgent.isInstalled() || LaunchAgent.isReachable();

async function isUp(): Promise<boolean> {
  const reply = await fetch(`${LOOPBACK}/manifest.webmanifest`, { signal: AbortSignal.timeout(2000) }).catch(
    () => undefined,
  );
  if (!reply?.ok) return false;
  const manifest = (await reply.json().catch(() => ({}))) as { name?: string };
  return manifest.name === NAME;
}

async function waitUntilUp(): Promise<boolean> {
  for (const end = Date.now() + 30_000; Date.now() < end; await sleep(500)) {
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

// A sidecar too busy to answer in time is still ours, and a restart is how a hung one is recovered.
const isSidecar = async (pid: number): Promise<boolean> =>
  (await isUp()) || holderOf(pid).split(/\s+/).includes(SERVER);

// launchd names its job in the environment it starts the job with, which no other parent sets.
const isLaunchdJob = (pid: number): boolean =>
  spawnSync("ps", ["-wwE", "-o", "command=", "-p", String(pid)], { encoding: "utf8" })
    .stdout.split(/\s+/)
    .includes(`XPC_SERVICE_NAME=${LaunchAgent.label}`);

const fingerprintSaying = async (): Promise<string | undefined> => {
  const reply = await fetch(`${LOOPBACK}/api/owner`, { signal: AbortSignal.timeout(1000) }).catch(() => undefined);
  const read = z.object({ state: z.string(), why: z.string().optional() }).safeParse(await reply?.json().catch(() => undefined));
  if (!read.success) return undefined;
  if (read.data.why) return `a change that needs your fingerprint will be refused, ${read.data.why}`;
  return read.data.state === "ready" ? "the fingerprint prompt can ask" : undefined;
};

async function status(): Promise<number> {
  const broken = Projects.problem();
  if (broken) console.error(`${broken}, so there are no projects until it is fixed`);
  const [pid] = listeners();
  if (pid && (await isUp())) {
    const where = isLaunchdJob(pid)
      ? "run by launchd in your login session"
      : "started outside launchd, so its shells may not reach your login session; sidecar restart hands it to launchd";
    console.log(`up at ${ADDRESS}, pid ${pid}, ${where}`);
    const saying = await fingerprintSaying();
    if (saying) console.log(saying);
    return 0;
  }
  if (pid) console.log(`down, and port ${PORT} is held by pid ${pid}, which is not the sidecar: ${holderOf(pid)}`);
  else console.log(`down. sidecar start brings it up at ${ADDRESS}`);
  return 1;
}

// Beside the build the server reads as it runs. Never blocking, because the lock's holder has to keep showing it is alive.
const compile = (): Promise<boolean> =>
  new Promise((done) => {
    mkdirSync(Sidecar.home(), { recursive: true });
    const log = openSync(BUILD_LOG, "w");
    console.log("building the sidecar");
    spawn(process.execPath, [NUXT, "build"], {
      cwd: ROOT,
      env: Runtime.asNode({ ...process.env, SIDECAR_BUILD_DIR: NEXT }),
      stdio: ["ignore", log, log],
    })
      .on("error", () => done(false))
      .on("close", (code) => done(code === 0));
  });

const swap = (): void => {
  rmSync(OLD, { recursive: true, force: true });
  if (existsSync(OUTPUT)) renameSync(OUTPUT, OLD);
  renameSync(NEXT, OUTPUT);
};

const canBuild = (): boolean => {
  if (!isPackage && !existsSync(NUXT)) console.error(`nuxt is not installed in ${ROOT}; run pnpm install there first`);
  else if (!canHandOff()) console.error(OUTSIDE);
  else return true;
  return false;
};

// A package carries its build, so a start has nothing to build and nothing to swap.
const build = async (): Promise<boolean> => isPackage || compile();

const swapIn = (): void => {
  if (!isPackage) swap();
};

// launchd starts the server, never this process, so a shell that outlived its login cannot pass that dead session to the server.
async function launch(): Promise<number> {
  const plan = job();
  release();
  const handed = await LaunchAgent.install(plan);
  if (!handed && !LaunchAgent.isCurrent(plan))
    console.error(`the LaunchAgent is out of date, and launchd keeps the old one until you run ${ROOT}/bin/sidecar restart in your own terminal`);
  if (await waitUntilUp()) {
    rmSync(OLD, { recursive: true, force: true });
    console.log(`up at ${ADDRESS}, run by launchd in your login session`);
    return 0;
  }
  console.error(`it did not come up; the log is ${LOG}${handed ? "" : `\n${OUTSIDE}`}`);
  return goBack();
}

// A build that passes can still crash at boot, so the build it replaced comes back and the release still reads as failed.
async function goBack(): Promise<number> {
  if (!existsSync(OLD)) return 1;
  rmSync(OUTPUT, { recursive: true, force: true });
  renameSync(OLD, OUTPUT);
  LaunchAgent.restart();
  console.error(
    (await waitUntilUp())
      ? `so the build it replaced runs again at ${ADDRESS}`
      : "and the build it replaced did not come up either",
  );
  return 1;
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
  if (!canBuild()) return 1;
  if (!(await build())) {
    console.error(`the build failed; the log is ${BUILD_LOG}`);
    return 1;
  }
  swapIn();
  return launch();
}

// The held file goes first, so launchd does not start the server again the moment it exits.
async function stop(): Promise<number> {
  hold();
  const [pid] = listeners();
  if (!pid) {
    console.log("already down");
    return 0;
  }
  if (!(await isSidecar(pid))) {
    release();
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

// The server keeps running through the build, so the page is covered for a few seconds and a failed build changes nothing.
const restart = async (): Promise<number> => {
  if (!canBuild()) return 1;
  if (!(await build())) {
    console.error(`the build failed, so the running sidecar stays as it was; the log is ${BUILD_LOG}`);
    return 1;
  }
  if ((await stop()) !== 0) return 1;
  swapIn();
  return launch();
};

// One checkout has one build folder, and a second build over a running one fails with no error.
const oneAtATime = (run: () => Promise<number>): Promise<number> =>
  Lock.around({
    file: join(Sidecar.home(), "server"),
    run,
    waited: (seconds) => console.log(`waited ${seconds} s for another sidecar restart`),
  }).catch((error: unknown) => {
    if (!Lock.isHeld(error)) throw error;
    console.error("another sidecar restart still runs after 5 minutes, so this one gave up");
    return 1;
  });

export const Server = {
  address: ADDRESS,
  isPackage,
  isUp,
  log: LOG,
  loopback: LOOPBACK,
  oneAtATime,
  restart: (): Promise<number> => oneAtATime(restart),
  start: (): Promise<number> => oneAtATime(start),
  status,
  stop: (): Promise<number> => oneAtATime(stop),
};
