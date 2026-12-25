import type { QuestionOption } from "../../../shared/types/question.ts";

const PAST = { label: 32, options: 3 };

/** Answers that say more than a button holds stand under one another, each with its letter. */
const isLettered = (options: QuestionOption[], isMulti = false): boolean =>
  isMulti ||
  options.length > PAST.options ||
  options.some(({ description, label }) => !!description || label.length > PAST.label);

export const QuestionAnswer = { isLettered };
