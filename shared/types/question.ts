import z from "zod";
import { Answers } from "../utils/answer.ts";

const Line = z.string().trim().min(1);

export interface Answer {
  label: string;
  description?: string;
}

/** An answer kept before it could say what happens once it is pressed is a bare text. */
export const Answer: z.ZodType<Answer> = z.preprocess(
  (given) => (typeof given === "string" ? { label: given } : given),
  z.object({
    label: Line.describe(Answers.LABEL),
    description: Line.optional().describe(Answers.DESCRIPTION),
  }),
);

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
