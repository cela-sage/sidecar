import { Env } from "~~/lib/env.ts";
import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { Closing } from "~~/server/utils/closing";

export default defineNitroPlugin((nitro) => {
  const stop = sweepEvery(Env.sweep.everyMs, () => {
    Closing.look().catch((error: unknown) => console.error("[closing] could not look at what needs Sidecar", error));
  });
  nitro.hooks.hook("close", stop);
});
