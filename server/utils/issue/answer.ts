import { LostConnection } from "../wrap/lost.ts";
import { WrapOffer } from "../wrap/offer.ts";
import { BlockedAsk } from "../permission/ask.ts";
import { ClaudeIssues } from "./claude.ts";
import { WorktreeAsk } from "../worktree/ask.ts";
import { Issues, type IssueKind } from "./raise.ts";

export interface IssueAnswer {
  about: string;
  pick: string;
}

export interface IssueAnswered {
  line: string;
  told?: string;
}

const ANSWERS: Record<IssueKind, (answer: IssueAnswer) => Promise<IssueAnswered | undefined>> = {
  blocked: BlockedAsk.answer,
  claude: ClaudeIssues.answer,
  folder: async () => undefined,
  limit: WrapOffer.answer,
  offline: LostConnection.answer,
  worktree: WorktreeAsk.answer,
};

const answer = async ({ card, pick }: { card: string; pick: string }): Promise<IssueAnswered | undefined> => {
  const issue = Issues.byCard(card);
  return issue && ANSWERS[issue.kind]({ about: issue.about, pick });
};

export const IssueAnswers = { answer };
