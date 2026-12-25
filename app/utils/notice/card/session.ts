import type { BlockedRow, BlockedState } from "~~/shared/types/permission";
import type { Question } from "~~/shared/types/question";
import type { AskedQuestion } from "~/stores/question";
import { Blocked } from "~/utils/blocked";
import type { BlockedCard, CardsAround, PermissionCard, QuestionCard } from "./kind";
import { Voices } from "./voice";

const RAISED_MS = 60 * 60 * 1000;
const BLOCK_LINES: Partial<Record<BlockedState, string>> = {
  approved: "Approved. It retries when this turn ends, and auto mode checks it again.",
  retrying: "A turn started there, and auto mode checks it again.",
  refused: "Auto mode refused it again, so it stays in Recently blocked.",
  letgo: "The model didn't retry it, so it stays in Recently blocked.",
};

interface Step {
  question: Question;
  tag: string;
}

/** The first question without an answer, or the last once each has one. */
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

/** A question an agent asks, or the tool it asks to use. */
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

// A block more than an hour old is for the list, or the first load after a release would raise a month of them.
const block = (row: BlockedRow, around: CardsAround): BlockedCard[] => {
  if (row.isGone || Date.now() - row.at > RAISED_MS) return [];
  return [
    {
      id: `blocked:${row.id}:${row.at}`,
      kind: "blocked",
      ref: `blocked:${row.id}`,
      at: new Date(row.at).toISOString(),
      ...Voices.ofSession(row.key, around),
      key: row.key,
      tag: row.tool ?? "Bash",
      text: row.command,
      line: BLOCK_LINES[row.state] ?? `Auto mode: ${Blocked.categoryOf(row.reason)}. Approving adds no rule.`,
      row,
    },
  ];
};

export const SessionCards = { block, question };
