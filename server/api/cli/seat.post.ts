import z from "zod";
import type { Seat } from "~~/shared/types/conversation/status";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { route, SessionKey } from "~~/server/utils/route";
import { Seating } from "~~/server/utils/team/seating";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { SeatMove } from "~~/server/utils/tasks/seat-move";

const Body = LaneCli.Asked.extend({
  key: SessionKey.optional(),
  team: z.string().min(1).optional(),
  domain: z.string().min(1).optional(),
  ticket: z.string().min(1).optional(),
  agent: z.string().min(1).optional(),
});

export default route({ body: Body }, ({ body }): { key: string; seat?: Seat } => {
  const { session, key: given, ...asked } = body;
  const key = given ?? keyOf(session);
  if (!key) throw createError({ statusCode: 400, statusMessage: "sidecar seat needs a key outside a conversation" });
  if (!asked.team && !asked.domain && !asked.ticket) {
    const seat = Seating.of(key);
    return seat ? { key, seat } : { key };
  }
  return { key, seat: SeatMove.run({ session, key, ...asked }) };
});
