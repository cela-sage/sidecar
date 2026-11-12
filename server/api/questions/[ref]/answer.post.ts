import z from "zod";
import { Owner } from "~~/server/utils/owner";
import { OwnPage } from "~~/server/utils/own-page";
import { OpenQuestions } from "~~/server/utils/sessions/questions";
import { OwnerAsks } from "~~/shared/utils/owner-asks";

const Body = z.object({ answers: z.record(z.string().min(1), z.string().min(1)) });

export default defineEventHandler(async (event): Promise<{ taken: boolean }> => {
  OwnPage.demand(event);
  const ref = getRouterParam(event, "ref") || "";
  const body = Body.safeParse(await readBody(event));
  if (!ref || !body.success) return { taken: false };
  const answer = { questions: OpenQuestions.questionsOf(ref), answers: body.data.answers };
  if (OwnerAsks.isForgotten(answer)) {
    throw createError({ statusCode: 403, statusMessage: "because the sidecar no longer holds this card" });
  }
  const reason = OwnerAsks.card(answer);
  if (reason) await Owner.confirm(reason);
  return { taken: await OpenQuestions.give({ ref, answers: body.data.answers }) };
});
