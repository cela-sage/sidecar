import z from "zod";
import { ReviewKeep, ReviewStep, type ReviewReply } from "~~/server/utils/review/keep";

const Body = z.object({ session: z.string().min(8), cwd: z.string().min(1), step: ReviewStep });

export default defineEventHandler(async (event): Promise<ReviewReply> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return ReviewKeep.step(asked);
});
