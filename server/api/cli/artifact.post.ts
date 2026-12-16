import z from "zod";
import { Commands } from "~~/server/utils/comment/cli";

const Body = z.object({ given: z.string().min(1), key: z.string().optional() });

export default defineEventHandler(async (event): Promise<{ slug: string }> => {
  const { given, key } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return { slug: Commands.artifact(given, key || undefined) };
});
