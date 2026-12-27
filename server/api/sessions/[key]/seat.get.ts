import { isKey } from "~~/server/utils/conversation/list/paths";
import { Param, route } from "~~/server/utils/route";
import { OwnAgents } from "~~/server/utils/team/own";
import type { Role } from "~~/shared/types/workstream/state";

export default route({ key: Param }, async ({ key }): Promise<{ seat?: Role }> => {
  const seat = isKey(key) ? await OwnAgents.seatOf(key) : undefined;
  return seat ? { seat: seat.role } : {};
});
