import { Refusal } from "../../../lib/refusal.ts";
import type { PressRecord } from "../../../shared/types/press.ts";
import type { DeliveryRefusal } from "../../../shared/types/conversation/status.ts";
import type { PressAskCard, PressQuestionCard } from "../../../shared/utils/press/index.ts";
import { OwnPage } from "../artifact/own-page.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { PressSettle, type PressContext } from "./settle.ts";

const WHY: Record<DeliveryRefusal, string> = {
  "no-live-session": "its conversation isn't running and didn't wake",
  "refused-by-inbox": "its conversation refused the message, so try again in a moment",
  "mod-not-ready": "its conversation hasn't finished starting, so try again in a moment",
  "dropped-as-repeat": "Claude Code dropped it as a repeat of the last message",
};

const tell = async ({ author, spot }: PressContext<unknown>, text: string): Promise<void> => {
  const sent = await deliver({ key: author.key ?? spot.conversation, text, fromPlugin: OwnPage.ORIGIN });
  if (!sent.delivered) throw new Refusal(`the answer did not reach the agent, because ${WHY[sent.reason]}`, 2);
};

const ask = (context: PressContext<PressAskCard>): Promise<PressRecord> => {
  const { card, ask: asked, spot } = context;
  const said = asked.act === "go" ? card.action : "Not now";
  return PressSettle.settle(spot, {
    slot: "card",
    isDeclined: asked.act === "no",
    run: async () => {
      await tell(context, `On your card "${card.title}": ${said}`);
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
      await tell(context, `On your question "${card.question}": ${said}`);
      return { line: said };
    },
  });
};

export const PressAnswers = { ask, question };
