import { isKey } from "~~/server/utils/conversation/list/paths";
import { Seats } from "~~/server/utils/team/seats";
import type { Role } from "~~/shared/types/workstream/state";

export default defineEventHandler((event): { seat?: Role } => {
  const key = getRouterParam(event, "key") || "";
  const seat = isKey(key) ? Seats.of(key) : undefined;
  return seat ? { seat } : {};
});
