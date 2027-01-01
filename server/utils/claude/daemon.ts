import { spawn } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import z from "zod";
import { Host } from "../../../lib/claude.ts";
import { Desktop } from "../../../lib/desktop.ts";
import { readTextSafe } from "../../../lib/file.ts";
import { Json } from "../../../lib/json.ts";
import { Pace } from "../../../lib/pace.ts";
import { Processes } from "../../../lib/processes.ts";
import { configRoot, isLiveRoot } from "../../../lib/sidecar/paths.ts";
import { Watched } from "../file/watch.ts";
import { UninstallPass } from "../uninstall/pass.ts";

const Lock = z.object({ origin: z.string(), pid: z.number(), startedAt: z.number() });
type Daemon = z.infer<typeof Lock>;

const STARTS_MS = 10_000;
const POLL_MS = 100;
const ON_DEMAND = "transient";
const LAUNCHD = "service";

const starts = Pace.shared();

const lockFile = (): string => join(configRoot(), "daemon.lock");

const running = (): Daemon | undefined => {
  const lock = Json.parse(Lock, readTextSafe(lockFile()));
  return lock && Processes.isAlive(lock.pid) ? lock : undefined;
};

const isUnderSidecar = async ({ pid }: Daemon): Promise<boolean> =>
  (await Processes.commandOf(await Processes.parentOf(pid))).includes(Desktop.launcher.name);

/** Claude Code leaves the launcher at each of its updates, and each of Sidecar's replaces the file macOS checks that launcher against. */
const isOurs = async (daemon: Daemon, launcher: string): Promise<boolean> =>
  statSync(launcher).ctimeMs < daemon.startedAt && (await isUnderSidecar(daemon));

const stop = async (): Promise<void> =>
  void (await Host.run(["daemon", "stop", "--any", "--keep-workers"], { timeoutMs: STARTS_MS }));

const start = async (launcher: string, args: string[]): Promise<void> => {
  const before = running()?.pid;
  let hasEnded = false;
  const end = (): void => void (hasEnded = true);
  spawn(launcher, args, { cwd: homedir(), detached: true, env: Host.env(), stdio: "ignore" })
    .on("error", end)
    .on("exit", end)
    .unref();
  const hasStarted = (): boolean => {
    const daemon = running();
    return !!daemon && daemon.pid !== before;
  };
  await Pace.until(() => hasEnded || hasStarted(), { every: POLL_MS, within: STARTS_MS });
  if (!hasStarted()) throw new Error("it did not start as Sidecar's");
};

/** One started on demand yields by itself, launchd would start its own again, and any other is stopped. The agents go on either way. */
const claim = async (): Promise<void> => {
  const app = Desktop.app();
  const claude = Host.link();
  if (UninstallPass.isOpen() || !claude || !isLiveRoot() || !existsSync(Desktop.launcher.program(app))) return;
  const [launcher, ...args] = Desktop.asItself(app, claude, "daemon", "run");
  const daemon = running();
  if (daemon && (daemon.origin === LAUNCHD || (await isOurs(daemon, launcher)))) return;
  if (daemon && daemon.origin !== ON_DEMAND) await stop();
  await start(launcher, args);
};

/** Has Claude Code's background service run as Sidecar's, since macOS names whoever started it in all that agents ask. */
const own = (): Promise<void> =>
  starts("own", () =>
    claim().catch((error: unknown) => console.error("[claude] its background service is not Sidecar's", error)),
  );

const release = async (): Promise<void> => {
  const daemon = running();
  if (daemon && (await isUnderSidecar(daemon))) await stop();
};

const keep = (): (() => void) => {
  const take = (): void => {
    if (running()) void own();
  };
  take();
  return Watched.hold(lockFile(), take);
};

const pid = (): number | undefined => running()?.pid;

export const ClaudeDaemon = { keep, own, pid, release };
