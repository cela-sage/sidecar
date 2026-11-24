import type { RunningRow, TurnLive, WorkedTurn } from "~~/shared/types/turn";
import { SheetTime } from "./sheet-time.ts";

const THOUSAND = 1000;
const MILLION = 1_000_000;
const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

const span = (ms: number): string => {
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ${seconds % 60} s`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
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

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? "" : "s"}`;

const withAgents = (count: number): string => (count ? ` with ${plural(count, "agent")}` : "");

const sentAt = (at: number, now = Date.now()): string => {
  const isToday = new Date(at).toDateString() === new Date(now).toDateString();
  return isToday ? clock.format(at) : `${SheetTime.dayOf(at)} · ${clock.format(at)}`;
};

const workedLine = ({ ms, isStopped, own, agents, agentTokens, until }: WorkedTurn): string => {
  const total = own + agentTokens;
  const when = ` · ${sentAt(until)}`;
  if (isStopped)
    return `Stopped after ${span(ms)}${total ? ` · about ↓ ${rounded(total)}` : ""}${withAgents(agents)}${when}`;
  return `Worked ${span(ms)}${total ? ` · ↓ ${tokens(total)}` : ""}${withAgents(agents)}${when}`;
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

const liveLine = (ms: number, live?: TurnLive): string => {
  if (!live) return span(ms);
  return `${span(ms)} · ↓ ${rounded(live.own + live.agentTokens)}${withAgents(live.agents)}`;
};

const liveTip = (live: TurnLive): string => {
  const split = live.agents ? ` · ${plural(live.agents, "agent")} ↓ ${tokens(live.agentTokens)}` : "";
  return `This conversation ↓ ${tokens(live.own)}${split}. An estimate until each step ends`;
};

const runningCount = (rows: RunningRow[], isCompact: boolean): string => {
  if (isCompact) return `${rows.length} running`;
  const agents = rows.filter((row) => row.kind === "agent").length;
  const shells = rows.length - agents;
  return [agents && plural(agents, "agent"), shells && plural(shells, "shell")].filter(Boolean).join(" · ");
};

const rowMeta = ({ startedAt, tokens: spent }: RunningRow, now: number): string => {
  const parts = [startedAt ? SheetTime.span(now - startedAt) : "", spent ? `↓ ${rounded(spent)}` : ""];
  return parts.filter(Boolean).join(" · ");
};

export const TurnFigures = {
  liveLine,
  liveTip,
  money,
  rowMeta,
  runningCount,
  sentAt,
  span,
  tokens,
  workedLine,
  workedTip,
};
