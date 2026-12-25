import z from "zod";
import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { SleeperSweep } from "~~/server/utils/sleeper/sweep";

export default defineNitroPlugin((nitro) => {
  const every = z.coerce.number().positive().catch(600_000).parse(process.env.SIDECAR_SLEEPER_SWEEP_MS);
  const stop = sweepEvery(every, () => {
    SleeperSweep.sweep().catch((error: unknown) => console.error("[sleeper] could not look at who sleeps", error));
  });
  nitro.hooks.hook("close", stop);
});
