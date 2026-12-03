import z from "zod";
import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { AskFollow } from "~~/server/utils/asks/follow";

export default defineNitroPlugin((nitro) => {
  const sweepMs = z.coerce.number().positive().catch(3000).parse(process.env.SIDECAR_ASKS_SWEEP_MS);
  const stops = [AskFollow.start(), sweepEvery(sweepMs, AskFollow.sweep)];
  nitro.hooks.hook("close", () => {
    for (const stop of stops) stop();
  });
});
