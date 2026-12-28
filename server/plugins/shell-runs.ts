import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import * as Events from "~~/server/db/events.ts";
import { ShellRuns } from "~~/server/utils/shell/runs";
import { Waits } from "~~/server/utils/wait";

const SWEEP_MS = 60_000;

export default defineNitroPlugin((nitro) => {
  Waits.recover(ShellRuns.recover());
  const unfollow = Events.follow(["pull.changed", "task.changed", "conversation.changed"], Waits.check);
  const stop = sweepEvery(SWEEP_MS, Waits.check);
  nitro.hooks.hook("close", () => {
    unfollow();
    stop();
    ShellRuns.end();
  });
});
