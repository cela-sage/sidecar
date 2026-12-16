import { NoticeFeeds } from "~~/server/utils/notice";
import type { NoticeFeed } from "~~/shared/types/notice";

export default defineEventHandler((): NoticeFeed => NoticeFeeds.feed());
