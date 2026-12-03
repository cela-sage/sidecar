import z from "zod";
import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { TeamContext } from "~~/server/utils/tasks/team-context";

export default defineNitroPlugin((nitro) => {
  const every = z.coerce.number().positive().catch(1000).parse(process.env.SIDECAR_CONTEXT_SWEEP_MS);
  const stop = sweepEvery(every, () => {
    TeamContext.sweep().catch((error: unknown) => console.error("[context] could not sweep", error));
  });
  nitro.hooks.hook("close", stop);
});
