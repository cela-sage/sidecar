import { OpenQuestions, type AskedQuestion } from "~~/server/utils/question/open";

export default defineEventHandler((): AskedQuestion[] => OpenQuestions.open());
