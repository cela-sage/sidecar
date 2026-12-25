import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { deliver } from "~~/server/utils/conversation/reach/inbox";
import { UserWords } from "~~/server/utils/conversation/reach/user";
import { Param, route } from "~~/server/utils/route";
import type { Delivery } from "~~/shared/types/conversation/status";

const Body = z.object({ text: z.string().min(1), slug: z.string().min(1).optional() });

export default route(
  { key: Param, body: Body.optional().catch(undefined) },
  async ({ key, body, event }): Promise<Delivery> => {
    if (!body) return { delivered: false, reason: "refused-by-inbox" };
    return OwnPage.is(event) ? UserWords.send({ key, ...body }) : deliver({ key, ...body, isMarked: false });
  },
);
