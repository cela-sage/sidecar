import type { Ask, AskOf } from "~~/shared/types/asks";
import { AskedCards } from "./ask";
import type { CardsAround, CardsInput, StackCard } from "./kind";
import { SessionCards } from "./session";
import { StoppedCards } from "./stopped";

const EXPLAINS_MS = 5000;

const isLogin = (ask: Ask): ask is AskOf<"login"> => ask.kind === "login";

const cardOf = (ask: Ask, around: CardsAround): StackCard[] => {
  if (ask.kind === "mention") return [AskedCards.mention(ask, around)];
  if (ask.kind === "escalation" || ask.kind === "hire") return [AskedCards.decision(ask, around)];
  if (ask.kind === "setup") return [AskedCards.setup(ask)];
  if (ask.kind === "dismiss") return [AskedCards.dismiss(ask, around)];
  return ask.kind === "prompt" ? [AskedCards.plan(ask, around)] : [];
};

const cardsOf = ({ asks, asked, askedAt = {}, blocked = [], stopped, ...around }: CardsInput): StackCard[] => {
  const ids = new Set(asks.map(({ id }) => id));
  const asking = new Set(asked.map(({ key }) => key));
  const isExplained = (ask: Ask): boolean =>
    ask.kind === "prompt" &&
    (asking.has(ask.detail.key) || (askedAt[ask.detail.key] ?? 0) >= Date.parse(ask.at) - EXPLAINS_MS);
  const questions = asked.filter(({ ref }) => ids.has(Notices.questionId(ref)));
  const blocks = blocked.filter(({ at, id }) => ids.has(Notices.blockId(id, at)));
  const rows = stopped?.rows.filter(({ at, key }) => ids.has(Notices.stoppedId(key, at))) ?? [];
  return [
    ...asks.filter((ask) => !isExplained(ask)).flatMap((ask) => cardOf(ask, around)),
    ...questions.flatMap((ask) => SessionCards.question(ask, around)),
    ...blocks.flatMap((row) => SessionCards.block(row, around)),
    ...AskedCards.login(asks.filter(isLogin)),
    ...StoppedCards.card({ batch: stopped?.batch, rows }, around),
  ];
};

export const NoticeCards = { cardsOf };
