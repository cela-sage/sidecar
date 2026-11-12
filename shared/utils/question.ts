import type { Question, QuestionOption, QuestionTool } from "../types/question.ts";
import { isObject } from "../../lib/text.ts";

const textOf = (value: unknown): string | undefined => (typeof value === "string" && value ? value : undefined);

const toolOf = (value: unknown): QuestionTool | undefined => {
  if (!isObject(value) || !("name" in value) || !("input" in value)) return undefined;
  const name = textOf(value.name);
  const input = textOf(value.input);
  return name && input ? { name, input } : undefined;
};

const optionOf = (value: unknown): QuestionOption[] => {
  if (!isObject(value) || !("label" in value)) return [];
  const label = textOf(value.label);
  const description = "description" in value ? textOf(value.description) : undefined;
  const isSessionOnly = "isSessionOnly" in value && value.isSessionOnly === true;
  const reason = "reason" in value ? textOf(value.reason) : undefined;
  return label
    ? [
        {
          label,
          ...(description ? { description } : {}),
          ...(isSessionOnly ? { isSessionOnly: true as const } : {}),
          ...(reason ? { reason } : {}),
        },
      ]
    : [];
};

// The tool's own input says multiSelect, the sidecar's turns say multi, and both read here.
const questionOf = (value: unknown): Question[] => {
  if (!isObject(value) || !("question" in value)) return [];
  const question = textOf(value.question);
  if (!question) return [];
  const header = "header" in value ? textOf(value.header) : undefined;
  const options = "options" in value && Array.isArray(value.options) ? value.options.flatMap(optionOf) : [];
  const isMulti = ("multi" in value && value.multi === true) || ("multiSelect" in value && value.multiSelect === true);
  const isClosed = "closed" in value && value.closed === true;
  const tool = "tool" in value ? toolOf(value.tool) : undefined;
  const line = "line" in value ? textOf(value.line) : undefined;
  return [
    {
      question,
      options,
      ...(header ? { header } : {}),
      ...(isMulti ? { multi: true as const } : {}),
      ...(isClosed ? { closed: true as const } : {}),
      ...(tool ? { tool } : {}),
      ...(line ? { line } : {}),
    },
  ];
};

const of = (value: unknown): Question[] | undefined => {
  const questions = Array.isArray(value) ? value.flatMap(questionOf) : [];
  return questions.length ? questions : undefined;
};

export const Questions = { of };
