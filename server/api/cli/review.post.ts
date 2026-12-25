import z from "zod";
import { ReviewKeep, ReviewStep, type ReviewNotes } from "~~/server/utils/review/keep";
import { route } from "~~/server/utils/route";

const Body = z.object({ session: z.string().min(8), cwd: z.string().min(1), step: ReviewStep });

export default route({ body: Body }, ({ body }): Promise<ReviewNotes> => ReviewKeep.hear(body));
