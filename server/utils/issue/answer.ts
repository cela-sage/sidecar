import { LostConnection } from "../wrap/lost.ts";
import { WrapOffer } from "../wrap/offer.ts";
import { ClaudeIssues } from "./claude.ts";
import { WorktreeAsk } from "../worktree/ask.ts";
import { Issues, type IssueKind } from "./raise.ts";

export interface IssueAnswer {
  about: string;
  pick: string;
}

export interface IssueAnswered {
  /** What the card says once it is pressed. */
  line: string;
  /** What the agent that asked goes on with, or nothing where Sidecar did all there is to do. */
  told?: string;
}

const ANSWERS: Record<IssueKind, (answer: IssueAnswer) => Promise<IssueAnswered | undefined>> = {
  claude: ClaudeIssues.answer,
  folder: async () => undefined,
  limit: WrapOffer.answer,
  offline: LostConnection.answer,
  worktree: WorktreeAsk.answer,
};

/** Does what the user pressed on the card of an issue. Any other card, or another answer, is the Project Lead's own. */
const answer = async ({ card, pick }: { card: string; pick: string }): Promise<IssueAnswered | undefined> => {
  const issue = Issues.byCard(card);
  return issue && ANSWERS[issue.kind]({ about: issue.about, pick });
};

export const IssueAnswers = { answer };
