import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { TeamContext } from "~~/server/utils/tasks/team-context";
import { Env } from "~~/lib/env.ts";

export default defineNitroPlugin((nitro) => {
  const stop = sweepEvery(Env.context.sweepMs, () => {
    TeamContext.sweep().catch((error: unknown) => console.error("[context] could not sweep", error));
  });
  nitro.hooks.hook("close", stop);
});
