import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { TeamBoards } from "~~/server/utils/sessions/team-boards";

const SWEEP_MS = 2000;

export default defineNitroPlugin((nitro) => {
  const stop = sweepEvery(SWEEP_MS, () => {
    try {
      TeamBoards.sweep();
    } catch (error) {
      console.error("[boards] could not sweep the team boards", error);
    }
  });
  nitro.hooks.hook("close", stop);
});
