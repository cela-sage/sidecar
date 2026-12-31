import { Refusal } from "../../../lib/refusal.ts";
import type { PressRecord } from "../../../shared/types/press.ts";
import { Unsaid } from "../../../shared/utils/conversation/unsaid.ts";
import { PressCards, PressSays, type PressAskCard, type PressQuestionCard } from "../../../shared/utils/press/index.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { IssueAnswers } from "../issue/answer.ts";
import { PressClose } from "./close.ts";
import { PressOthers } from "./other/ask.ts";
import { OthersTold } from "./other/told.ts";
import { PressSettle, type PressContext, type PressMade } from "./settle.ts";
import { PressTell, type PressAnswer } from "./tell.ts";
import type { PressAsked } from "./versions.ts";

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

const closedOf = (one: PressAsked): string =>
  `This also closed ${one.id}, "${PressClose.wordsOf(one)}", which you linked to it.`;

const question = async (context: PressContext<PressQuestionCard>): Promise<PressRecord> => {
  const { card, ask: asked, id, spot } = context;
  const pick = card.options.find(({ label }) => label === asked.pick)?.label;
  const brought = pick ? undefined : PressOthers.ideaOf(spot, asked.pick);
  const said = pick ?? brought?.label ?? asked.text?.trim();
  if (!said) throw new Refusal("this card takes one of its options or your own words", 2);
  const about = PressCards.aboutOf(card);
  const linked = id ? await PressClose.linked({ conversation: spot.conversation, id }) : [];
  const more = [...(brought ? [OthersTold.ideaOf(brought)] : []), ...linked.map(closedOf)].join("\n");
  const record = await PressSettle.settle(spot, {
    slot: "card",
    said,
    run: async () => (pick && (await act(context, pick))) || tell(context, { about, said, ...filled({ more }) }),
  });
  if (record.card?.state === "done") PressClose.closeFor(about, linked);
  return record;
};

export const PressAnswers = { ask, question };
