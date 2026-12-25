import { Env } from "~~/lib/env.ts";
import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { SleeperSweep } from "~~/server/utils/sleeper/sweep";

export default defineNitroPlugin((nitro) => {
  const stop = sweepEvery(Env.sleeper.sweepMs, () => {
    SleeperSweep.sweep().catch((error: unknown) => console.error("[sleeper] could not look at who sleeps", error));
  });
  nitro.hooks.hook("close", stop);
});
