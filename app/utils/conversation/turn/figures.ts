import type { RunningRow, TurnLive, WorkedTurn } from "~~/shared/types/board";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { plural } from "../../../../shared/utils/text.ts";

export interface WorkedFor {
  /** Its own figures are on their way, so its steps say no time in their place. */
  isCounting?: boolean;
  results: Map<string, ConversationTurn>;
  work: ConversationTurn[];
  worked?: WorkedTurn;
}

const THOUSAND = 1000;
const MILLION = 1_000_000;

const span = (ms: number): string => {
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ${seconds % 60} s`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
};

const roughly = (ms: number): string => {
  const minutes = Math.round(ms / 60_000);
  return minutes && minutes < 60 ? `${minutes} min` : span(ms);
};

const tenth = (value: number): string => String(Math.round(value * 10) / 10);

const tokens = (count: number): string => {
  if (count < THOUSAND) return String(count);
  if (count < 10 * THOUSAND) return `${tenth(count / THOUSAND)}k`;
  if (count < MILLION - THOUSAND / 2) return `${Math.round(count / THOUSAND)}k`;
  return `${tenth(count / MILLION)}M`;
};

const rounded = (count: number): string => {
  if (count < THOUSAND) return "<1k";
  return count < MILLION - THOUSAND / 2 ? `${Math.round(count / THOUSAND)}k` : `${tenth(count / MILLION)}M`;
};

const withAgents = (count: number): string => (count ? ` with ${plural(count, "agent")}` : "");

const workedLine = ({ ms, isStopped, own, agents, agentTokens }: WorkedTurn): string => {
  const total = own + agentTokens;
  if (isStopped) return `Stopped after ${span(ms)}${total ? ` · about ↓ ${rounded(total)}` : ""}${withAgents(agents)}`;
  return `Worked ${span(ms)}${total ? ` · ↓ ${tokens(total)}` : ""}${withAgents(agents)}`;
};

/** How long a turn took, from its own figures or from the steps it left. */
const workedFor = ({ isCounting = false, results, work, worked }: WorkedFor): string => {
  if (worked) return `${worked.isStopped ? "Stopped after" : "Worked for"} ${roughly(worked.ms)}`;
  if (isCounting) return "Worked";
  const from = work[0]?.at ?? 0;
  const until = Math.max(from, ...work.map(({ at, ref }) => (ref ? results.get(ref)?.at : undefined) ?? at));
  return `Worked for ${roughly(Math.max(until - from, 1000))}`;
};

const money = (usd: number): string => `$${Math.max(usd, 0.01).toFixed(2)}`;

const workedTip = ({
  isStopped,
  own,
  agents,
  agentTokens,
  newInput,
  cacheReads,
  usd,
  pricedAs,
}: WorkedTurn): string => {
  const figure = isStopped ? rounded : tokens;
  const split = agents
    ? `This conversation ↓ ${figure(own)} · ${plural(agents, "agent")} ↓ ${figure(agentTokens)}\n`
    : "";
  const standIn = pricedAs ? ` · priced as ${SessionModels.nameOf(pricedAs)}` : "";
  const cost = usd ? ` · ${isStopped ? "about " : ""}${money(usd)}${standIn}` : "";
  return `${split}New input ${tokens(newInput)} · Cache reads ${tokens(cacheReads)}${cost}`;
};

const workedWhole = (worked: WorkedTurn): string =>
  [workedLine(worked), ...workedTip(worked).split("\n")].filter(Boolean).join(" · ");

const liveTip = (live: TurnLive): string => {
  const split = live.agents ? ` · ${plural(live.agents, "agent")} ↓ ${tokens(live.agentTokens)}` : "";
  return `This conversation ↓ ${tokens(live.own)}${split}. An estimate until each step ends`;
};

const rowMeta = ({ startedAt, tokens: spent }: RunningRow, now: number): string => {
  const parts = [startedAt ? SheetTime.span(now - startedAt) : "", spent ? `↓ ${rounded(spent)}` : ""];
  return parts.filter(Boolean).join(" · ");
};

export const TurnFigures = {
  liveTip,
  money,
  rowMeta,
  span,
  tokens,
  workedFor,
  workedWhole,
};
