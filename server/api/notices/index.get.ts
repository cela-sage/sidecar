import { NoticeFeeds } from "~~/server/utils/notices";
import type { NoticeFeed } from "~~/shared/types/notices";

export default defineEventHandler((): NoticeFeed => NoticeFeeds.feed());
