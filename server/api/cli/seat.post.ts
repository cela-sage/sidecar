import z from "zod";
import type { Seat } from "~~/shared/types/conversation/status";
import { isKey, keyOf } from "~~/server/utils/conversation/list/paths";
import { Seating } from "~~/server/utils/team/seating";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { SeatMove } from "~~/server/utils/tasks/seat-move";

const Body = LaneCli.Asked.extend({
  key: z.string().toLowerCase().refine(isKey, "a conversation's 8-hex key").optional(),
  team: z.string().min(1).optional(),
  domain: z.string().min(1).optional(),
  ticket: z.string().min(1).optional(),
  agent: z.string().min(1).optional(),
});

export default defineEventHandler(async (event): Promise<{ key: string; seat?: Seat }> => {
  const { session, key: given, ...asked } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const key = given ?? keyOf(session);
  if (!key) throw createError({ statusCode: 400, statusMessage: "sidecar seat needs a key outside a conversation" });
  if (!asked.team && !asked.domain && !asked.ticket) {
    const seat = Seating.of(key);
    return seat ? { key, seat } : { key };
  }
  const moved = async (): Promise<{ key: string; seat: Seat }> => ({
    key,
    seat: SeatMove.run({ session, key, ...asked }),
  });
  return await moved().catch(TaskRoute.refused);
});
