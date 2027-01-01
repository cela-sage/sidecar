import { Refusal } from "../../../lib/refusal.ts";
import type { PressRecord } from "../../../shared/types/press.ts";
import type { Answer } from "../../../shared/types/question.ts";
import { Unsaid } from "../../../shared/utils/conversation/unsaid.ts";
import { PressCards, PressSays, type PressAskCard, type PressQuestionCard } from "../../../shared/utils/press/index.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { IssueAnswers } from "../issue/answer.ts";
import { Trust } from "../person/trust.ts";
import { PressClose } from "./close.ts";
import { PressOthers } from "./other/ask.ts";
import { OthersTold } from "./other/told.ts";
import { PressSettle, type PressContext, type PressMade } from "./settle.ts";
import { PressTell, type PressAnswer } from "./tell.ts";
import type { PressAsked } from "./versions.ts";

interface Chosen {
  linked: PressAsked[];
  said: string;
  brought?: Answer;
}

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

const choose = async (
  context: PressContext<PressQuestionCard>,
  { brought, linked, said }: Chosen,
): Promise<PressMade> => {
  const { author, card, spot } = context;
  const { about, options } = card;
  const isPick = said === options[0]?.label;
  const counted = about ? Trust.heard({ about, isPick, key: author.key ?? spot.conversation }) : undefined;
  const told = [brought && OthersTold.ideaOf(brought), ...linked.map(closedOf), counted?.told].filter(Boolean);
  const came = told.join("\n\n");
  const made = await tell(context, { about: PressCards.aboutOf(card), said, ...filled({ came }) });
  counted?.keep();
  return made;
};

const question = async (context: PressContext<PressQuestionCard>): Promise<PressRecord> => {
  const { card, ask: asked, id, spot } = context;
  const pick = card.options.find(({ label }) => label === asked.pick)?.label;
  const brought = pick ? undefined : PressOthers.ideaOf(spot, asked.pick);
  const said = pick ?? brought?.label ?? asked.text?.trim();
  if (!said) throw new Refusal("this card takes one of its options or your own words", 2);
  const linked = id ? await PressClose.linked({ conversation: spot.conversation, id }) : [];
  const record = await PressSettle.settle(spot, {
    slot: "card",
    said,
    run: async () => (pick && (await act(context, pick))) || choose(context, { linked, said, ...filled({ brought }) }),
  });
  if (record.card?.state === "done") PressClose.closeFor(PressCards.aboutOf(card), linked);
  return record;
};

export const PressAnswers = { ask, question };
