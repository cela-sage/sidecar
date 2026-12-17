import { isKey } from "~~/server/utils/conversation/list/paths";
import { Worked } from "~~/server/utils/conversation/turn/work";
import type { WorkedTurn } from "~~/shared/types/board";

export default defineEventHandler((event): WorkedTurn[] => {
  const key = getRouterParam(event, "key") || "";
  return isKey(key) ? Worked.of(key) : [];
});
