import { isKey } from "~~/server/utils/sessions/paths";
import { Worked } from "~~/server/utils/sessions/worked";
import type { WorkedTurn } from "~~/shared/types/turn";

export default defineEventHandler((event): WorkedTurn[] => {
  const key = getRouterParam(event, "key") || "";
  return isKey(key) ? Worked.of(key) : [];
});
