import z from "zod";
import { ReviewKeep, ReviewStep, type ReviewNotes } from "~~/server/utils/review/keep";

const Body = z.object({ session: z.string().min(8), cwd: z.string().min(1), step: ReviewStep });

export default defineEventHandler(async (event): Promise<ReviewNotes> => {
  const heard = await readValidatedBody(event, (raw) => Body.parse(raw));
  return ReviewKeep.hear(heard);
});
