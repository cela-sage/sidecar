import { monitorEventLoopDelay } from "node:perf_hooks";
import { Log } from "../../../lib/log/index.ts";

const LOOK_MS = 10_000;
const STUCK_MS = 500;
// A Mac that slept looks like one long wait.
const ASLEEP_MS = 60_000;

/** Notes when the server answered nobody for a while because one piece of work held it. */
const watch = (): (() => void) => {
  const delay = monitorEventLoopDelay({ resolution: 20 });
  delay.enable();
  const timer = setInterval(() => {
    const ms = Math.round(delay.max / 1e6);
    delay.reset();
    if (ms >= STUCK_MS && ms < ASLEEP_MS) Log.note({ kind: "slow", what: "server", ms });
  }, LOOK_MS);
  timer.unref();
  return () => {
    clearInterval(timer);
    delay.disable();
  };
};

export const PaceLog = { watch };
