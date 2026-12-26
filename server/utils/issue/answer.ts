import { WorktreeAsk } from "../worktree/ask.ts";
import { Issues, type IssueKind } from "./raise.ts";

export interface IssueAnswer {
  about: string;
  pick: string;
}

export interface IssueAnswered {
  /** What the card says once it is pressed. */
  line: string;
  /** What the Project Lead hears of it. */
  told: string;
}

const ANSWERS: Record<IssueKind, (answer: IssueAnswer) => Promise<IssueAnswered | undefined>> = {
  folder: async () => undefined,
  worktree: WorktreeAsk.answer,
};

/** Does what the user pressed on the card of an issue. Any other card, or another answer, is the Project Lead's own. */
const answer = async ({ card, pick }: { card: string; pick: string }): Promise<IssueAnswered | undefined> => {
  const issue = Issues.byCard(card);
  return issue && ANSWERS[issue.kind]({ about: issue.about, pick });
};

export const IssueAnswers = { answer };
