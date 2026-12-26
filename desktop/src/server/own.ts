import { type ChildProcess, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { Pace } from "../../../lib/pace.ts";
import { Desktop } from "../../../lib/desktop.ts";
import { Env } from "../../../lib/env.ts";
import { SidecarServer } from "../../../lib/server/address.ts";
import { LaunchAgent } from "../../../lib/sidecar/launch-agent.ts";

export interface ServerCopy {
  bundle: string;
  entry: string;
  root: string;
}

const LAUNCH_MS = 90_000;
const REVIVE_MS = 30_000;
const ENDS_MS = 5000;
const POLL_MS = 500;

let copy: ServerCopy | undefined;
let child: ChildProcess | undefined;
let reviving: Promise<boolean> | undefined;

const stop = (): boolean => !!child?.kill();

// The port is free only once the old process is gone.
const ended = async (): Promise<void> => {
  if (child && stop()) await once(child, "exit", { signal: AbortSignal.timeout(ENDS_MS) }).catch(() => undefined);
};

const spawned = ({ bundle, entry, root }: ServerCopy): ChildProcess => {
  if (!existsSync(entry)) throw new Error(`no Sidecar server build at ${entry}`);
  const [program, ...args] = Desktop.serverProgram(bundle, entry);
  return spawn(program, args, {
    env: Env.inherit({
      NITRO_HOST: "localhost",
      NITRO_PORT: SidecarServer.port,
      SIDECAR_OWNER_CHECK: join(dirname(entry), "..", "native", "Sidecar"),
      SIDECAR_ROOT: root,
    }),
    stdio: "ignore",
  });
};

// A server installed as a LaunchAgent is launchd's to run, so the app asks launchd for it rather than racing it for the port.
const bring = async (ask: () => boolean, within: number): Promise<void> => {
  if (await SidecarServer.isUp()) return;
  if (!(LaunchAgent.isInstalled() && ask())) {
    if (!copy) throw new Error("the app has not said which server is its own");
    await ended();
    child = spawned(copy);
  }
  if (!(await Pace.until(SidecarServer.isUp, { every: POLL_MS, within })))
    throw new Error("Sidecar's server did not come up");
};

/** Starts the server the app comes with, or the one launchd runs, unless one answers already. */
const start = async (own: ServerCopy): Promise<void> => {
  copy = own;
  await bring(LaunchAgent.start, LAUNCH_MS);
};

// A stop or a restart in a terminal holds the server down on purpose, and a start in the middle of one would run half a build.
const isFree = (): Promise<boolean> =>
  Pace.until(async () => !LaunchAgent.isHeld() || (await SidecarServer.isUp()), { every: POLL_MS, within: REVIVE_MS });

// Only the user's own press goes over a hold, or ends a server that hangs.
const revived = async (isAsked: boolean): Promise<boolean> => {
  if (isAsked) LaunchAgent.release();
  else if (!(await isFree())) return false;
  const ask = isAsked ? (): boolean => LaunchAgent.restart() || LaunchAgent.start() : LaunchAgent.start;
  await bring(ask, REVIVE_MS).catch((error: unknown) => console.error(`[server] ${String(error)}`));
  return SidecarServer.isUp();
};

/** Starts a server that stopped answering, and says whether it answers again. */
const revive = (isAsked: boolean): Promise<boolean> =>
  (reviving ??= revived(isAsked).finally(() => (reviving = undefined)));

export const OwnServer = { revive, start, stop };
