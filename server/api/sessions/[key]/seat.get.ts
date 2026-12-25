import { isKey } from "~~/server/utils/conversation/list/paths";
import { Param, route } from "~~/server/utils/route";
import { Seats } from "~~/server/utils/team/seats";
import type { Role } from "~~/shared/types/workstream/state";

export default route({ key: Param }, ({ key }): { seat?: Role } => {
  const seat = isKey(key) ? Seats.of(key) : undefined;
  return seat ? { seat } : {};
});
