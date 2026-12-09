import z from "zod";
import { OwnPage } from "~~/server/utils/own-page";
import { deliver } from "~~/server/utils/sessions/inbox";
import { Seating } from "~~/server/utils/sessions/seating";
import type { Delivery } from "~~/shared/types/session";
import { TaskCaller } from "~~/server/utils/tasks/caller";
import { TaskLane } from "~~/server/utils/tasks/lane";
import { TicketMentions } from "~~/server/utils/ticket/mentions";

const Body = z.object({ text: z.string().min(1), slug: z.string().min(1).optional() });

export default defineEventHandler(async (event): Promise<Delivery> => {
  const key = getRouterParam(event, "key") || "";
  const body = Body.safeParse(await readBody(event));
  if (!key || !body.success) return { delivered: false, reason: "refused-by-inbox" };
  const sent = await deliver({ key, ...body.data, ...OwnPage.sending(event) });
  const from = TaskCaller.titleByKey(key);
  const seat = Seating.of(key);
  if (sent.delivered && from && OwnPage.is(event))
    TaskLane.heard({ caller: { who: "YOU", from, ...(seat ? { seat } : {}) }, kind: "message", ...body.data });
  if (sent.delivered && OwnPage.is(event))
    TicketMentions.record({ text: body.data.text, caller: { who: "YOU" }, where: { kind: "conversation", key } });
  return sent;
});
