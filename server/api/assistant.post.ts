import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { ChiefOfStaff } from "~~/server/utils/door/chief";
import type { Started } from "~~/shared/types/conversation/spawn";

const Body = z.object({
  text: z.string().trim().min(1),
  slug: z.string().min(1).optional(),
  project: z.string().min(1).optional(),
});

export default defineEventHandler(async (event): Promise<Started> => {
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  return ChiefOfStaff.start({ ...body, sending: OwnPage.sending(event) });
});
