import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { ChatAsked } from "~~/server/utils/notice/asked";
import { deliver } from "~~/server/utils/conversation/reach/inbox";
import { HelperWork } from "~~/server/utils/helper/work";
import { Reactions } from "~~/server/utils/conversation/turn/reactions";
import { Seating } from "~~/server/utils/team/seating";
import type { Delivery } from "~~/shared/types/conversation/status";
import { TaskCaller } from "~~/server/utils/workstream/caller";
import { TaskLane } from "~~/server/utils/workstream/lane";
import { TicketMentions } from "~~/server/utils/ticket/mentions";

const Body = z.object({
  text: z.string().min(1),
  slug: z.string().min(1).optional(),
  reactedTo: z.number().optional(),
});

export default defineEventHandler(async (event): Promise<Delivery> => {
  const key = getRouterParam(event, "key") || "";
  const body = Body.safeParse(await readBody(event));
  if (!key || !body.success) return { delivered: false, reason: "refused-by-inbox" };
  const { reactedTo, ...said } = body.data;
  const sent = await deliver({ key, ...said, ...OwnPage.sending(event) });
  if (sent.delivered && reactedTo && OwnPage.is(event)) Reactions.heard(key, reactedTo);
  if (sent.delivered && OwnPage.is(event)) ChatAsked.put(key);
  if (sent.delivered && OwnPage.is(event)) HelperWork.heardDirect(key, said.text);
  const from = TaskCaller.titleByKey(key);
  const seat = Seating.of(key);
  if (sent.delivered && from && OwnPage.is(event))
    TaskLane.heard({ caller: { who: "YOU", from, ...(seat ? { seat } : {}) }, kind: "message", ...said });
  if (sent.delivered && OwnPage.is(event))
    TicketMentions.record({ text: said.text, caller: { who: "YOU" }, where: { kind: "conversation", key } });
  return sent;
});
