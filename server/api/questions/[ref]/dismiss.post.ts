import { OwnPage } from "~~/server/utils/own-page";
import { OpenQuestions } from "~~/server/utils/sessions/questions";

export default defineEventHandler((event): { dismissed: true } => {
  OwnPage.demand(event);
  OpenQuestions.dismiss(getRouterParam(event, "ref") || "");
  return { dismissed: true };
});
