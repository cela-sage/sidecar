import z from "zod";
import { Blocked } from "~~/server/utils/permission/blocked";

const Body = z.object({
  words: z.string().min(1),
  state: z.enum(["approved", "retrying"]),
});

export default defineEventHandler(async (event): Promise<void> => {
  const { words, state } = await readValidatedBody(event, (raw) => Body.parse(raw));
  Blocked.follow({ key: getRouterParam(event, "key") ?? "", words, state });
});
