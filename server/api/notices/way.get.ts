import { NoticeWays } from "~~/server/utils/notice/way";
import type { NoticeWayPick } from "~~/shared/types/notice";

export default defineEventHandler((): NoticeWayPick => ({ way: NoticeWays.now() }));
