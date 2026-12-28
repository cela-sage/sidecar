import { Refusal } from "../../../lib/refusal.ts";
import type { PressRecord } from "../../../shared/types/press.ts";
import { Unsaid } from "../../../shared/utils/conversation/unsaid.ts";
import { PressSays, type PressAskCard, type PressQuestionCard } from "../../../shared/utils/press/index.ts";
import { IssueAnswers } from "../issue/answer.ts";
import { PressSettle, type PressContext, type PressMade } from "./settle.ts";
import { PressTell, type PressAnswer } from "./tell.ts";

const tell = async (context: PressContext<unknown>, told: PressAnswer): Promise<PressMade> => {
  await PressTell.answer(context, told);
  return { line: told.said };
};

const ask = (context: PressContext<PressAskCard>): Promise<PressRecord> => {
  const { card, ask: asked, spot } = context;
  const said = asked.act === "go" ? card.action : PressSays.NO;
  return PressSettle.settle(spot, {
    slot: "card",
    said,
    isDeclined: asked.act === "no",
    run: () => tell(context, { about: card.title, said }),
  });
};

const act = async (context: PressContext<PressQuestionCard>, pick: string): Promise<PressMade | undefined> => {
  const answered = context.id ? await IssueAnswers.answer({ card: context.id, pick }) : undefined;
  if (!answered) return undefined;
  if (answered.told && !Unsaid.is(context.spot.conversation))
    await PressTell.tell(context, { text: answered.told, what: "the answer" });
  return { line: answered.line };
};

const question = (context: PressContext<PressQuestionCard>): Promise<PressRecord> => {
  const { card, ask: asked, spot } = context;
  const pick = asked.pick && card.options.includes(asked.pick) ? asked.pick : undefined;
  const said = pick ?? asked.text?.trim();
  if (!said) throw new Refusal("this card takes one of its options or your own words", 2);
  const about = card.question ?? card.options.join(" or ");
  return PressSettle.settle(spot, {
    slot: "card",
    said,
    run: async () => (pick && (await act(context, pick))) || tell(context, { about, said }),
  });
};

export const PressAnswers = { ask, question };
