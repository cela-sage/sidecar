import { AskFollow } from "~~/server/utils/asks/follow";
import { NoticeRing } from "~~/server/utils/notice/ring";
import { NoticeWays } from "~~/server/utils/notice/way";

export default defineNitroPlugin((nitro) => {
  NoticeWays.carry();
  const stops = [AskFollow.start(), AskFollow.sweep.start(), NoticeRing.start()];
  nitro.hooks.hook("close", () => {
    for (const stop of stops) stop();
  });
});
