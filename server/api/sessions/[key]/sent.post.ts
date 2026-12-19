import z from "zod";
import { Sent } from "~~/server/utils/conversation/reach/sent";
import type { SentAnswer } from "~~/shared/types/conversation/sent";

const Key = z.string().regex(/^[0-9a-f]{8}$/);
const Body = z.object({ text: z.string().min(1) });

export default defineEventHandler(async (event): Promise<SentAnswer> => {
  const key = Key.safeParse(getRouterParam(event, "key"));
  const body = Body.safeParse(await readBody(event));
  if (!key.success || !body.success) return { isSent: false };
  return Sent.take({ key: key.data, text: body.data.text });
});
