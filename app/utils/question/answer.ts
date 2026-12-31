import type { Question, QuestionOption } from "../../../shared/types/question.ts";

export interface PressedAnswer extends QuestionOption {
  tone?: "danger" | "primary" | "secondary";
}

export interface ShownQuestion extends Omit<Question, "options"> {
  options: PressedAnswer[];
}

const BUTTONS = { chars: 32, count: 2 };

export type AnswersShape = "buttons" | "rows" | "tiles";

const isLong = ({ description, label }: QuestionOption): boolean => !!description || label.length > BUTTONS.chars;

const shapeOf = (options: QuestionOption[], isMulti = false): AnswersShape => {
  if (!isMulti && options.length > 1 && options.every(({ svg }) => svg)) return "tiles";
  return isMulti || options.length > BUTTONS.count || options.some(isLong) ? "rows" : "buttons";
};

const isList = (options: QuestionOption[], isMulti?: boolean): boolean => shapeOf(options, isMulti) !== "buttons";

export const QuestionAnswer = { isList, shapeOf };
