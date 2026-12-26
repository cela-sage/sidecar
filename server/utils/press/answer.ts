import { Refusal } from "../../../lib/refusal.ts";
import type { PressRecord } from "../../../shared/types/press.ts";
import type { PressAskCard, PressQuestionCard } from "../../../shared/utils/press/index.ts";
import { OwnPage } from "../artifact/own-page.ts";
import { IssueAnswers } from "../issue/answer.ts";
import { PressSettle, type PressContext, type PressMade } from "./settle.ts";
import { PressTell } from "./tell.ts";

const SENDER = { fromPlugin: OwnPage.ORIGIN };

interface Said<Card extends PressAskCard | PressQuestionCard> {
  context: PressContext<Card>;
  on: string;
  said: string;
}

const tell = async <Card extends PressAskCard | PressQuestionCard>({
  context,
  on,
  said,
}: Said<Card>): Promise<PressMade> => {
  await PressTell.tell(context, { text: `On your ${on}: ${said}`, what: "the answer", sender: SENDER });
  return { line: said };
};

const ask = (context: PressContext<PressAskCard>): Promise<PressRecord> => {
  const { card, ask: asked, spot } = context;
  const said = asked.act === "go" ? card.action : "Not now";
  return PressSettle.settle(spot, {
    slot: "card",
    isDeclined: asked.act === "no",
    run: () => tell({ context, on: `card "${card.title}"`, said }),
  });
};

// Sidecar acts itself on a question it had the agent ask, so the agent hears from Sidecar what was done.
const act = async (context: PressContext<PressQuestionCard>, pick: string): Promise<PressMade | undefined> => {
  const answered = context.id ? await IssueAnswers.answer({ card: context.id, pick }) : undefined;
  if (!answered) return undefined;
  if (answered.told) await PressTell.tell(context, { text: answered.told, what: "the answer" });
  return { line: answered.line };
};

const question = (context: PressContext<PressQuestionCard>): Promise<PressRecord> => {
  const { card, ask: asked, spot } = context;
  const pick = asked.pick && card.options.includes(asked.pick) ? asked.pick : undefined;
  const said = pick ?? asked.text?.trim();
  if (!said) throw new Refusal("this card takes one of its options or your own words", 2);
  const on = `question "${card.question ?? card.options.join(" or ")}"`;
  return PressSettle.settle(spot, {
    slot: "card",
    run: async () => (pick && (await act(context, pick))) || tell({ context, on, said }),
  });
};

export const PressAnswers = { ask, question };
