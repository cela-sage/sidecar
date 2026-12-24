import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { ChiefOfStaff } from "~~/server/utils/chief";
import { ChatAsked } from "~~/server/utils/notice/asked";
import type { Started } from "~~/shared/types/conversation/spawn";

const Body = z.object({
  text: z.string().trim().min(1),
  slug: z.string().min(1).optional(),
  project: z.string().min(1).optional(),
});

export default defineEventHandler(async (event): Promise<Started> => {
  OwnPage.demand(event);
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  const started = await ChiefOfStaff.start(body);
  if (started.started && started.key) ChatAsked.put(started.key);
  return started;
});
