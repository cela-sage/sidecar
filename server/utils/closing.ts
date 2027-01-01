import { minBy } from "es-toolkit";
import { Env } from "../../lib/env.ts";
import { LaunchAgent } from "../../lib/sidecar/launch-agent.ts";
import { isLiveRoot } from "../../lib/sidecar/paths.ts";
import type { StillNeeded } from "../../shared/types/desktop.ts";
import { DockWork } from "../../shared/utils/dock.ts";
import { filled } from "../../shared/utils/filled.ts";
import { Quit } from "../../shared/utils/quit.ts";
import { ClaudeDaemon } from "./claude/daemon.ts";
import { StopAll } from "./conversation/process/stop-all.ts";
import { DockTabs } from "./dock/index.ts";
import { Mac } from "./notice/mac.ts";
import { Routines } from "./routine/index.ts";
import { ShellRuns } from "./shell/runs.ts";
import { UninstallPass } from "./uninstall/pass.ts";
import { Waits } from "./wait/index.ts";
import { WrapSeats } from "./wrap/seats.ts";

const ANSWERED_MS = 100;
const GONE_MS = 5000;

let aloneSince: number | undefined;

const stillNeeded = async (): Promise<StillNeeded> => {
  const wakes = WrapSeats.wakes();
  const starting = Routines.all().filter(({ isPaused }) => !isPaused);
  return {
    awake: await StopAll.online(),
    commands: DockTabs.list().filter(DockWork.isBusy).length + ShellRuns.running(),
    resuming: wakes.length,
    starting: starting.length,
    waiting: Waits.waiting().length,
    ...filled({ resumesAt: wakes[0], startsAt: minBy(starting, ({ next = Infinity }) => next)?.next }),
  };
};

// `pnpm dev` and a test server end with the terminal that started them.
const isLaunchds = (): boolean => !import.meta.dev && isLiveRoot() && Env.server.launchdJob === LaunchAgent.label;

// Nitro waits out open streams before its close hook, and a browser tab can hold one for half a minute.
const end = (): void => {
  process.kill(process.pid, "SIGTERM");
  setTimeout(() => {
    ShellRuns.end();
    process.exit(0);
  }, GONE_MS);
};

const close = async (): Promise<void> => {
  await ClaudeDaemon.release().catch((error: unknown) =>
    console.error("[closing] Claude Code's background service stays up", error),
  );
  if (!isLaunchds()) return;
  LaunchAgent.hold("closed");
  setTimeout(end, ANSWERED_MS);
};

const look = async (): Promise<void> => {
  if (!isLaunchds()) return;
  const isNeeded = Mac.isAppOpen() || UninstallPass.isOpen() || Quit.isNeeded(await stillNeeded());
  aloneSince = isNeeded ? undefined : (aloneSince ?? Date.now());
  if (aloneSince && Date.now() - aloneSince >= Env.server.aloneMs) await close();
};

export const Closing = { close, look, stillNeeded };
