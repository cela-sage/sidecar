import { Env } from "~~/lib/env.ts";
import { MakerSweep } from "~~/server/utils/git/maker/sweep";

// The first read goes through every transcript, so it waits until the app has opened.
export default defineNitroPlugin((nitro) => {
  let stop: (() => void) | undefined;
  const timer = setTimeout(() => (stop = MakerSweep.start()), Env.maker.delayMs);
  nitro.hooks.hook("close", () => {
    clearTimeout(timer);
    stop?.();
  });
});
