import { Param, route } from "~~/server/utils/route";
import { SeatLoads } from "~~/server/utils/team/load";
import { OwnAgents } from "~~/server/utils/team/own";
import type { SeatLoad } from "~~/shared/types/usage";

export default route({ key: Param }, async ({ key }): Promise<SeatLoad> => {
  const seat = await OwnAgents.seatOf(key);
  return SeatLoads.of(seat?.role);
});
