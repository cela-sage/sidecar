import type { Question } from "~~/shared/types/question";
import type { AskedQuestion } from "~/stores/question";
import type { CardsAround, PermissionCard, QuestionCard } from "./kind";
import { Voices } from "./voice";

interface Step {
  question: Question;
  tag: string;
}

const stepOf = ({ picks, questions }: AskedQuestion): Step | undefined => {
  const open = questions.findIndex((one) => !picks[one.question]);
  const question = questions.at(open);
  if (!question) return undefined;
  const parts = [
    question.header,
    questions.length > 1 && `${Math.max(open, 0) + 1} of ${questions.length}`,
    question.multi && "pick any",
  ];
  return { question, tag: parts.filter(Boolean).join(" · ") };
};

const question = (ask: AskedQuestion, around: CardsAround): (PermissionCard | QuestionCard)[] => {
  const step = stepOf(ask);
  if (!step) return [];
  const { at, key, ref } = ask;
  const { options, question: words, tool } = step.question;
  const base = { id: `question:${ref}`, at, ...Voices.ofSession(key, around), ref, key, ask, question: step.question };
  return tool
    ? [{ ...base, kind: "permission", tag: tool.name, text: tool.input, tool, options }]
    : [{ ...base, kind: "question", tag: step.tag, text: words }];
};

export const SessionCards = { question };
