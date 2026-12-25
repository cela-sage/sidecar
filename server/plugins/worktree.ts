import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { WorktreeSweep } from "~~/server/utils/worktree/sweep";

const SWEEP_MS = 60_000;

export default defineNitroPlugin((nitro) => {
  const stop = sweepEvery(SWEEP_MS, () => {
    WorktreeSweep.sweep().catch((error: unknown) => console.error("[worktree] could not sweep", error));
  });
  nitro.hooks.hook("close", stop);
});
