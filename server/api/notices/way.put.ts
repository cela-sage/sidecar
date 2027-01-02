import { NoticeWays } from "~~/server/utils/notice/way";
import { route } from "~~/server/utils/route";
import { NoticeWayPick } from "~~/shared/types/notice";

export default route({ body: NoticeWayPick }, ({ body: { way } }): NoticeWayPick => {
  NoticeWays.pick(way);
  return { way };
});
