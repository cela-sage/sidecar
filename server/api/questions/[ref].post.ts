import z from "zod";
import { OpenQuestions } from "~~/server/utils/question/open";
import { Param, route, SessionKey } from "~~/server/utils/route";
import { OwnAgents } from "~~/server/utils/team/own";
import { Questions } from "~~/shared/utils/question";

const Body = z.object({ key: SessionKey, questions: z.array(z.unknown()) });

export default route({ ref: Param, body: Body }, async ({ ref, body: { key, questions } }): Promise<void> => {
  await OwnAgents.demand(key);
  const asked = Questions.of(questions);
  if (!asked) throw createError({ statusCode: 400, statusMessage: "that is no question to ask" });
  OpenQuestions.ask({ key, ref, questions: asked });
});
