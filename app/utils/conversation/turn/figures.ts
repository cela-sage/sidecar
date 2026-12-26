import type { RunningRow, TurnLive, WorkedTurn } from "~~/shared/types/conversation/turn/state";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { plural } from "../../../../shared/utils/text.ts";
import { Count } from "../../../../shared/utils/count.ts";
import { When } from "../../../../shared/utils/when.ts";

export interface WorkedFor {
  /** Its own figures are on their way, so its steps say no time in their place. */
  isCounting?: boolean;
  results: Map<string, ConversationTurn>;
  work: ConversationTurn[];
  worked?: WorkedTurn;
}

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

const rounded = (count: number): string => (count < 1000 ? "<1k" : Count.whole(count));

const withAgents = (count: number): string => (count ? ` with ${plural(count, "agent")}` : "");

const workedLine = ({ ms, isStopped, own, agents, agentTokens }: WorkedTurn): string => {
  const total = own + agentTokens;
  if (isStopped) return `Stopped after ${span(ms)}${total ? ` · about ↓ ${rounded(total)}` : ""}${withAgents(agents)}`;
  return `Worked ${span(ms)}${total ? ` · ↓ ${Count.fine(total)}` : ""}${withAgents(agents)}`;
};

/** How long a turn took, from its own figures or from the steps it left. */
const workedFor = ({ isCounting = false, results, work, worked }: WorkedFor): string => {
  if (worked) return `${worked.isStopped ? "Stopped after" : "Worked for"} ${roughly(worked.ms)}`;
  if (isCounting) return "Worked";
  const from = work[0]?.at ?? 0;
  const until = Math.max(from, ...work.map(({ at, ref }) => (ref ? results.get(ref)?.at : undefined) ?? at));
  return `Worked for ${roughly(Math.max(until - from, 1000))}`;
};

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
  const figure = isStopped ? rounded : Count.fine;
  const split = agents
    ? `This conversation ↓ ${figure(own)} · ${plural(agents, "agent")} ↓ ${figure(agentTokens)}\n`
    : "";
  const standIn = pricedAs ? ` · priced as ${SessionModels.nameOf(pricedAs)}` : "";
  const cost = usd ? ` · ${isStopped ? "about " : ""}${Count.money(usd)}${standIn}` : "";
  return `${split}New input ${Count.fine(newInput)} · Cache reads ${Count.fine(cacheReads)}${cost}`;
};

const workedWhole = (worked: WorkedTurn): string =>
  [workedLine(worked), ...workedTip(worked).split("\n")].filter(Boolean).join(" · ");

const liveTip = (live: TurnLive): string => {
  const split = live.agents ? ` · ${plural(live.agents, "agent")} ↓ ${Count.fine(live.agentTokens)}` : "";
  return `This conversation ↓ ${Count.fine(live.own)}${split}. An estimate until each step ends`;
};

const rowMeta = ({ startedAt, tokens: spent }: RunningRow, now: number): string => {
  const parts = [startedAt ? When.elapsed(now - startedAt) : "", spent ? `↓ ${rounded(spent)}` : ""];
  return parts.filter(Boolean).join(" · ");
};

export const TurnFigures = {
  liveTip,
  rowMeta,
  workedFor,
  workedWhole,
};
