import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { AskFollow } from "~~/server/utils/asks/follow";
import { NoticeRing } from "~~/server/utils/notice/ring";
import { Env } from "~~/lib/env.ts";

export default defineNitroPlugin((nitro) => {
  const stops = [AskFollow.start(), NoticeRing.start(), sweepEvery(Env.asks.sweepMs, AskFollow.sweep)];
  nitro.hooks.hook("close", () => {
    for (const stop of stops) stop();
  });
});
