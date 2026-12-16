import z from "zod";
import { Asked } from "~~/server/utils/question/record";

const Body = z.looseObject({ id: z.string().min(1) });

export default defineEventHandler(async (event): Promise<{ heard: boolean }> => {
  const body = Body.safeParse(await readBody(event));
  if (!body.success) return { heard: false };
  Asked.heard(body.data.id, body.data);
  return { heard: true };
});
