import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { deliver } from "~~/server/utils/conversation/reach/inbox";
import type { Delivery } from "~~/shared/types/conversation/status";
import { SlashCommand } from "~~/shared/utils/command";

const Body = z.object({ name: z.string().refine(SlashCommand.isName), args: z.string() });

export default defineEventHandler(async (event): Promise<Delivery> => {
  OwnPage.demand(event);
  const key = getRouterParam(event, "key") || "";
  const body = Body.safeParse(await readBody(event));
  if (!key || !body.success) return { delivered: false, reason: "refused-by-inbox" };
  return deliver({ key, text: JSON.stringify({ do: "command", ...body.data }) });
});
