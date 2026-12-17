import z from "zod";
import { Blocked } from "~~/server/utils/permission/blocked";

const Body = z.object({ command: z.string().min(1) });

export default defineEventHandler(async (event): Promise<void> => {
  const { command } = await readValidatedBody(event, (raw) => Body.parse(raw));
  Blocked.ran(getRouterParam(event, "key") ?? "", command);
});
