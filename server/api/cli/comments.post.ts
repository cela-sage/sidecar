import z from "zod";
import { Commands, type CommentsAsk } from "~~/server/utils/comment/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = z.object({
  given: z.string().min(1),
  text: z.string().optional(),
  reply: z.string().min(1).optional(),
  resolve: z.string().min(1).optional(),
  json: z.boolean().optional(),
  ingest: z.string().min(1).optional(),
  noIngest: z.boolean().optional(),
}) satisfies z.ZodType<CommentsAsk>;

export default defineEventHandler(async (event): Promise<{ lines: string[] }> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    return { lines: Commands.comments(asked) };
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
