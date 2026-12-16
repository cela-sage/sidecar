import { AskAnswers, AnswerBody } from "~~/server/utils/asks/answer";
import { AskFollow } from "~~/server/utils/asks/follow";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { TaskRoute } from "~~/server/utils/workstream/route";

export default defineEventHandler(async (event): Promise<unknown> => {
  OwnPage.demand(event);
  const ask = AskFollow.find(getRouterParam(event, "id") ?? "");
  if (!ask) throw createError({ statusCode: 403, statusMessage: AskAnswers.FORGOTTEN });
  if (ask.state !== "open") throw createError({ statusCode: 409, statusMessage: "because it was answered already" });
  const body = await readValidatedBody(event, (raw) => AnswerBody.parse(raw));
  return AskAnswers.answer(ask, { body, sending: OwnPage.sending(event) }).catch(TaskRoute.refused);
});
