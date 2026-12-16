import { OpenQuestions } from "~~/server/utils/question/open";

export default defineEventHandler((event): { closed: true } => {
  OpenQuestions.close(getRouterParam(event, "ref") || "");
  return { closed: true };
});
