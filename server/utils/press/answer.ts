import { Refusal } from "../../../lib/refusal.ts";
import type { PressRecord } from "../../../shared/types/press.ts";
import type { PressAskCard, PressQuestionCard } from "../../../shared/utils/press/index.ts";
import { OwnPage } from "../artifact/own-page.ts";
import { PressSettle, type PressContext } from "./settle.ts";
import { PressTell } from "./tell.ts";

const SENDER = { fromPlugin: OwnPage.ORIGIN };

const ask = (context: PressContext<PressAskCard>): Promise<PressRecord> => {
  const { card, ask: asked, spot } = context;
  const said = asked.act === "go" ? card.action : "Not now";
  return PressSettle.settle(spot, {
    slot: "card",
    isDeclined: asked.act === "no",
    run: async () => {
      await PressTell.tell(context, {
        text: `On your card "${card.title}": ${said}`,
        what: "the answer",
        sender: SENDER,
      });
      return { line: said };
    },
  });
};

const question = (context: PressContext<PressQuestionCard>): Promise<PressRecord> => {
  const { card, ask: asked, spot } = context;
  const said = (asked.pick && card.options.includes(asked.pick) ? asked.pick : undefined) ?? asked.text?.trim();
  if (!said) throw new Refusal("this card takes one of its options or your own words", 2);
  return PressSettle.settle(spot, {
    slot: "card",
    run: async () => {
      await PressTell.tell(context, {
        text: `On your question "${card.question}": ${said}`,
        what: "the answer",
        sender: SENDER,
      });
      return { line: said };
    },
  });
};

export const PressAnswers = { ask, question };
