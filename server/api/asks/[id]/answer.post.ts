import { AskAnswers, AnswerBody } from "~~/server/utils/asks/answer";
import { AskFollow } from "~~/server/utils/asks/follow";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Param, ownRoute } from "~~/server/utils/route";

export default ownRoute({ id: Param, body: AnswerBody }, ({ id, body, event }): Promise<unknown> => {
  const ask = AskFollow.find(id);
  if (!ask) throw createError({ statusCode: 403, statusMessage: AskAnswers.FORGOTTEN });
  if (ask.state !== "open") throw createError({ statusCode: 409, statusMessage: "because it was answered already" });
  return AskAnswers.answer(ask, { body, sending: OwnPage.sending(event) });
});
