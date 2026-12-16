import z from "zod";
import { Resolve } from "~~/server/utils/artifact/slug";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = z.object({ given: z.string().min(1), session: z.string().optional() });

export default defineEventHandler(async (event): Promise<{ slug: string }> => {
  const { given, session } = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    return { slug: Resolve.page(given, session || undefined) };
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
