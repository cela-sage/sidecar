import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Feedback } from "~~/server/utils/conversation/reach/feedback";
import type { FeedbackDone } from "~~/shared/types/conversation/feedback";

const Body = z.object({ text: z.string().trim().min(1) });

export default defineEventHandler(async (event): Promise<FeedbackDone> => {
  OwnPage.demand(event);
  const { text } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return Feedback.send(text);
});
