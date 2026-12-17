import { OwnPage } from "~~/server/utils/artifact/own-page";
import { OpenQuestions } from "~~/server/utils/question/open";

export default defineEventHandler((event): { dismissed: true } => {
  OwnPage.demand(event);
  OpenQuestions.dismiss(getRouterParam(event, "ref") || "");
  return { dismissed: true };
});
