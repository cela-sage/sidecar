import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import * as Events from "~~/server/db/events.ts";
import { Routines } from "~~/server/utils/routine";

const SWEEP_MS = 60_000;

export default defineNitroPlugin((nitro) => {
  const unfollow = Events.follow(
    ["conversation.changed", "projects.changed", "task.changed"],
    () => void Routines.check(),
  );
  const stop = sweepEvery(SWEEP_MS, () => void Routines.check());
  nitro.hooks.hook("close", () => {
    unfollow();
    stop();
  });
});
