import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { ChatAsked } from "~~/server/utils/notice/asked";
import { deliver } from "~~/server/utils/conversation/reach/inbox";
import { HelperWork } from "~~/server/utils/helper/work";
import { Reactions } from "~~/server/utils/conversation/turn/reactions";
import { Param, route } from "~~/server/utils/route";
import { Seating } from "~~/server/utils/team/seating";
import type { Delivery } from "~~/shared/types/conversation/status";
import { TaskCaller } from "~~/server/utils/workstream/caller";
import { TaskNotes } from "~~/server/utils/workstream/notes";
import { TicketMentions } from "~~/server/utils/ticket/mentions";
import { filled } from "~~/shared/utils/filled";

const Body = z.object({
  text: z.string().min(1),
  slug: z.string().min(1).optional(),
  reactedTo: z.number().optional(),
});

export default route(
  { key: Param, body: Body.optional().catch(undefined) },
  async ({ key, body, event }): Promise<Delivery> => {
    if (!body) return { delivered: false, reason: "refused-by-inbox" };
    const { reactedTo, ...said } = body;
    const sent = await deliver({ key, ...said, ...OwnPage.sending(event) });
    if (!sent.delivered || !OwnPage.is(event)) return sent;
    if (reactedTo) Reactions.heard(key, reactedTo);
    ChatAsked.put(key);
    HelperWork.heardDirect(key, said.text);
    const from = TaskCaller.titleByKey(key);
    const seat = Seating.of(key);
    if (from) TaskNotes.heard({ caller: { who: "YOU", from, ...filled({ seat }) }, kind: "message", ...said });
    TicketMentions.record({ text: said.text, caller: { who: "YOU" }, where: { kind: "conversation", key } });
    return sent;
  },
);
