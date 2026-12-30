import { Param, route } from "~~/server/utils/route";
import { OwnAgents } from "~~/server/utils/team/own";
import { type ToolOffer, Tools } from "~~/shared/utils/tool";

export default route({ key: Param }, async ({ key }): Promise<{ tools: ToolOffer[] }> => {
  const seat = await OwnAgents.seatOf(key);
  return { tools: seat ? Tools.offersFor(seat) : [] };
});
