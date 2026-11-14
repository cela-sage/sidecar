import z from "zod";
import { AskFollow } from "~~/server/utils/asks/follow";

export default defineNitroPlugin((nitro) => {
  const sweepMs = z.coerce.number().positive().catch(3000).parse(process.env.SIDECAR_ASKS_SWEEP_MS);
  const stop = AskFollow.start(sweepMs);
  nitro.hooks.hook("close", stop);
});
