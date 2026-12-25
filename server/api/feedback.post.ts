import z from "zod";
import { Feedback } from "~~/server/utils/conversation/reach/feedback";
import { ownRoute } from "~~/server/utils/route";
import type { FeedbackDone } from "~~/shared/types/conversation/feedback";

const Body = z.object({ text: z.string().trim().min(1) });

export default ownRoute({ body: Body }, ({ body: { text } }): Promise<FeedbackDone> => Feedback.send(text));
