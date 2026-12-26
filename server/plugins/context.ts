import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { Compaction } from "~~/server/utils/conversation/turn/compaction";
import { Efforts } from "~~/server/utils/team/efforts";
import { Env } from "~~/lib/env.ts";

const sweep = async (): Promise<void> => {
  await Efforts.sweep();
  await Compaction.sweep();
};

export default defineNitroPlugin((nitro) => {
  const stop = sweepEvery(Env.context.sweepMs, () => {
    sweep().catch((error: unknown) => console.error("[context] could not sweep", error));
  });
  nitro.hooks.hook("close", stop);
});
