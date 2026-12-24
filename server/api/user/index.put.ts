import z from "zod";
import { SidecarConfig } from "~~/lib/config";
import type { UserName } from "~~/shared/types/user";

const NAME_MAX = 60;
const Body = z.object({ name: z.string().trim().min(1).max(NAME_MAX) });

export default defineEventHandler(async (event): Promise<UserName> => {
  const { name } = await readValidatedBody(event, Body.parse);
  SidecarConfig.write({ user: name });
  return { name };
});
