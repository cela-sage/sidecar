import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { Follows } from "~~/server/utils/conversation/list/follow";

export default defineNitroPlugin((nitro) => {
  const stop = sweepEvery(250, () => {
    try {
      Follows.notice();
    } catch (error) {
      console.error("[move] could not read the processes", error);
    }
  });
  nitro.hooks.hook("close", stop);
});
