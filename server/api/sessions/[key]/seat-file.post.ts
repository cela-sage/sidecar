import { isKey } from "~~/server/utils/sessions/paths";
import { SeatFiles } from "~~/server/utils/sessions/seat-file";

export default defineEventHandler((event): { text?: string } => {
  const key = getRouterParam(event, "key") || "";
  const text = isKey(key) ? SeatFiles.passOn(key) : undefined;
  return text ? { text } : {};
});
