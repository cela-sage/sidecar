import z from "zod";
import { OwnPage } from "~~/server/utils/own-page";
import { Stopped } from "~~/server/utils/sessions/stopped";
import type { StoppedResult } from "~~/shared/types/stopped";

const Body = z.object({ keys: z.array(z.string().min(1)).min(1).max(100) });

export default defineEventHandler(async (event): Promise<StoppedResult[]> => {
  OwnPage.demand(event);
  const body = Body.safeParse(await readBody(event));
  if (!body.success) throw createError({ statusCode: 400, statusMessage: "keys is a list of conversation keys" });
  return Stopped.press(body.data.keys, OwnPage.sending(event));
});
