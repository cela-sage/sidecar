import z from "zod";
import { Blocked } from "~~/server/utils/permission/blocked";

const Body = z.object({
  tool: z.string().optional(),
  what: z.string(),
  command: z.string().min(1),
  reason: z.string(),
});

export default defineEventHandler(async (event): Promise<void> => {
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  Blocked.heard({ key: getRouterParam(event, "key") ?? "", ...body });
});
