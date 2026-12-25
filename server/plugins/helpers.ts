import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { HelperHome } from "~~/server/utils/helper/home";
import { HelperThread } from "~~/server/utils/helper/thread";
import { LiveTurns } from "~~/server/utils/conversation/turn/live";

const SWEEP_MS = 60_000;

export default defineNitroPlugin((nitro) => {
  LiveTurns.heard.on("turned", (turned) => {
    HelperThread.heard(turned).catch((error: unknown) => console.error("[helper] could not follow its turn", error));
  });
  const stop = sweepEvery(SWEEP_MS, () => {
    HelperThread.settle().catch((error: unknown) => console.error("[helper] could not look at them all", error));
    void HelperHome.sweep();
  });
  nitro.hooks.hook("close", stop);
});
