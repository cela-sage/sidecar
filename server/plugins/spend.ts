import { Env } from "~~/lib/env.ts";
import { SpendSweep } from "~~/server/utils/usage/spend/sweep";

// The first count reads every transcript, so it waits until the app has opened.
export default defineNitroPlugin((nitro) => {
  let stop: (() => void) | undefined;
  const timer = setTimeout(() => (stop = SpendSweep.start()), Env.spend.delayMs);
  nitro.hooks.hook("close", () => {
    clearTimeout(timer);
    stop?.();
  });
});
