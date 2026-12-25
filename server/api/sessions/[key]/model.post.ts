import z from "zod";
import { deliver } from "~~/server/utils/conversation/reach/inbox";
import { Param, ownRoute } from "~~/server/utils/route";
import type { Delivery } from "~~/shared/types/conversation/status";

const Body = z.object({ model: z.string().regex(/^claude-[a-z0-9-]{2,60}$/) });

export default ownRoute(
  { key: Param, body: Body.optional().catch(undefined) },
  async ({ key, body }): Promise<Delivery> => {
    if (!body) return { delivered: false, reason: "refused-by-inbox" };
    return deliver({ key, text: JSON.stringify({ do: "model", model: body.model }) });
  },
);
