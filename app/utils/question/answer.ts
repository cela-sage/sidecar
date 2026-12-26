import type { QuestionOption } from "../../../shared/types/question.ts";

const PAST = { label: 32, options: 3 };

const isLettered = (options: QuestionOption[], isMulti = false): boolean =>
  isMulti ||
  options.length > PAST.options ||
  options.some(({ description, label }) => !!description || label.length > PAST.label);

export const QuestionAnswer = { isLettered };
