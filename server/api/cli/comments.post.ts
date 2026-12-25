import z from "zod";
import { Commands, type CommentsAsk } from "~~/server/utils/comment/cli";
import { route } from "~~/server/utils/route";

const Body = z.object({
  given: z.string().min(1),
  text: z.string().optional(),
  reply: z.string().min(1).optional(),
  resolve: z.string().min(1).optional(),
  json: z.boolean().optional(),
  ingest: z.string().min(1).optional(),
  noIngest: z.boolean().optional(),
}) satisfies z.ZodType<CommentsAsk>;

export default route({ body: Body }, ({ body }): { lines: string[] } => ({ lines: Commands.comments(body) }));
