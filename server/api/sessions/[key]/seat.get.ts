import { isKey } from "~~/server/utils/sessions/paths";
import { Seats } from "~~/server/utils/sessions/seats";
import type { Role } from "~~/shared/types/task";

export default defineEventHandler((event): { seat?: Role } => {
  const key = getRouterParam(event, "key") || "";
  const seat = isKey(key) ? Seats.of(key) : undefined;
  return seat ? { seat } : {};
});
