import z from "zod";
import { deliver } from "~~/server/utils/conversation/reach/inbox";
import { Param, ownRoute } from "~~/server/utils/route";
import type { Delivery } from "~~/shared/types/conversation/status";
import { SlashCommand } from "~~/shared/utils/command";

const Body = z.object({ name: z.string().refine(SlashCommand.isName), args: z.string() });

export default ownRoute(
  { key: Param, body: Body.optional().catch(undefined) },
  async ({ key, body }): Promise<Delivery> => {
    if (!body) return { delivered: false, reason: "refused-by-inbox" };
    return deliver({ key, text: JSON.stringify({ do: "command", ...body }) });
  },
);
