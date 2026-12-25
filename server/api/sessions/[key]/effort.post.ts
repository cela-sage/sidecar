import z from "zod";
import type { ControlAction } from "~~/hooks/conversation/control";
import { deliver } from "~~/server/utils/conversation/reach/inbox";
import { Param, ownRoute } from "~~/server/utils/route";
import { Seats } from "~~/server/utils/team/seats";
import type { Delivery } from "~~/shared/types/conversation/status";

const Body = z.object({ effort: z.enum(Seats.EFFORTS) });

export default ownRoute({ key: Param, body: Body }, ({ key, body }): Promise<Delivery> => {
  const pick: ControlAction = { do: "effort", level: body.effort, isOwn: true };
  return deliver({ key, text: JSON.stringify(pick) });
});
