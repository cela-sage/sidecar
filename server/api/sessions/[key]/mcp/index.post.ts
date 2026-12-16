import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Mcp } from "~~/server/utils/conversation/config/mcp";
import type { McpDone } from "~~/shared/types/conversation/mcp";

const Body = z.object({
  act: z.enum(["reconnect", "disable", "enable", "login"]),
  server: z.string().min(1),
});

export default defineEventHandler(async (event): Promise<McpDone> => {
  OwnPage.demand(event);
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  return Mcp.change({ key: getRouterParam(event, "key") || "", ...body });
});
