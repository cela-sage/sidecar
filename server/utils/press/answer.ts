import { Refusal } from "../../../lib/refusal.ts";
import type { PressRecord } from "../../../shared/types/press.ts";
import type { PressAskCard, PressQuestionCard } from "../../../shared/utils/press/index.ts";
import { OwnPage } from "../artifact/own-page.ts";
import { PressSettle, type PressContext } from "./settle.ts";
import { PressTell } from "./tell.ts";

const SENDER = { fromPlugin: OwnPage.ORIGIN };

interface Said<Card extends PressAskCard | PressQuestionCard> {
  context: PressContext<Card>;
  on: string;
  said: string;
  isDeclined?: boolean;
}

const settle = <Card extends PressAskCard | PressQuestionCard>({
  context,
  on,
  said,
  isDeclined = false,
}: Said<Card>): Promise<PressRecord> =>
  PressSettle.settle(context.spot, {
    slot: "card",
    isDeclined,
    run: async () => {
      await PressTell.tell(context, { text: `On your ${on}: ${said}`, what: "the answer", sender: SENDER });
      return { line: said };
    },
  });

const ask = (context: PressContext<PressAskCard>): Promise<PressRecord> => {
  const { card, ask: asked } = context;
  const said = asked.act === "go" ? card.action : "Not now";
  return settle({ context, on: `card "${card.title}"`, said, isDeclined: asked.act === "no" });
};

const question = (context: PressContext<PressQuestionCard>): Promise<PressRecord> => {
  const { card, ask: asked } = context;
  const said = (asked.pick && card.options.includes(asked.pick) ? asked.pick : undefined) ?? asked.text?.trim();
  if (!said) throw new Refusal("this card takes one of its options or your own words", 2);
  return settle({ context, on: `question "${card.question}"`, said });
};

export const PressAnswers = { ask, question };
