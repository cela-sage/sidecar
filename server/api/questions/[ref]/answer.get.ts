import { OpenQuestions, type QuestionAnswers } from "~~/server/utils/question/open";
import { Param, route } from "~~/server/utils/route";

export default route({ ref: Param }, async ({ ref, event }): Promise<QuestionAnswers | ""> => {
  if (OpenQuestions.isDismissed(ref)) {
    setResponseStatus(event, 410);
    return "";
  }
  if (!OpenQuestions.has(ref)) {
    setResponseStatus(event, 404);
    return "";
  }
  const gone = new AbortController();
  event.node.res.once("close", () => gone.abort());
  const answers = await OpenQuestions.wait(ref, { signal: gone.signal });
  if (answers) return answers;
  setResponseStatus(event, 204);
  return "";
});
