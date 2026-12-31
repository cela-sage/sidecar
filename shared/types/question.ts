import z from "zod";
import { Answers } from "../utils/answer.ts";

const DRAWING_CHARS = 6000;

const Line = z.string().trim().min(1);

export const Drawing = z
  .string()
  .trim()
  .max(DRAWING_CHARS)
  .regex(/^<svg[\s>][\s\S]*<\/svg>$/, "It is one whole <svg>");

export interface Answer {
  label: string;
  description?: string;
  svg?: string;
}

/** An answer kept before it could say what happens once it is pressed is a bare text. */
export const Answer: z.ZodType<Answer> = z.preprocess(
  (given) => (typeof given === "string" ? { label: given } : given),
  z.object({
    label: Line.describe(Answers.LABEL),
    description: Line.optional().describe(Answers.DESCRIPTION),
    svg: Drawing.optional().describe(Answers.SVG),
  }),
);

/** Answers with a drawing stand side by side, so one without would leave a hole. */
export const AnswerList = z
  .array(Answer)
  .refine((all) => all.every(({ svg }) => svg) || !all.some(({ svg }) => svg), "Give every answer an `svg`, or none");

export interface QuestionOption extends Answer {
  isSessionOnly?: true;
  reason?: string;
}

export interface QuestionTool {
  name: string;
  input: string;
}

export interface Question {
  question: string;
  header?: string;
  multi?: true;
  closed?: true;
  tool?: QuestionTool;
  line?: string;
  options: QuestionOption[];
}
