import type { Question, QuestionOption } from "../../../shared/types/question.ts";

export interface PressedAnswer extends QuestionOption {
  tone?: "danger" | "primary" | "secondary";
}

export interface ShownQuestion extends Omit<Question, "options"> {
  options: PressedAnswer[];
}

const BUTTONS = { chars: 32, count: 2 };

const isList = (options: QuestionOption[], isMulti = false): boolean =>
  isMulti ||
  options.length > BUTTONS.count ||
  options.some(({ description, label }) => !!description || label.length > BUTTONS.chars);

export const QuestionAnswer = { isList };
