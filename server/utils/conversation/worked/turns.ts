import { sumBy } from "es-toolkit";
import type { TurnRequest, WorkedTurn } from "../../../../shared/types/conversation/turn/state.ts";
import { transcriptOf } from "../list/transcripts.ts";
import { WorkedAgents } from "./agents.ts";
import { foldOf, openRow, type Closed } from "./fold.ts";

const turnOf = ({ output, ...row }: Closed, isOpen: boolean): WorkedTurn => ({
  ...row,
  isOpen,
  own: output,
  agents: 0,
  agentTokens: 0,
});

// A background agent can outlast its turn, and what it spends still belongs to the turn that started it.
const of = (key: string): WorkedTurn[] => {
  const ref = transcriptOf(key);
  if (!ref) return [];
  const fold = foldOf(ref);
  const open = openRow(fold);
  const rows = [...fold.closed.map((one) => turnOf(one, false)), ...(open ? [turnOf(open, true)] : [])];
  for (const agent of WorkedAgents.of(ref)) {
    const row = rows.findLast(({ at }) => at <= agent.at);
    if (!row) continue;
    row.agents += 1;
    row.agentTokens += agent.output;
    row.newInput += agent.newInput;
    row.cacheReads += agent.cacheReads;
    row.usd += agent.usd;
    if (agent.pricedAs) row.pricedAs ??= agent.pricedAs;
  }
  return rows;
};

const totalOf = (key: string): number => sumBy(of(key), ({ usd }) => usd);

const pullRequestOf = (key: string): TurnRequest | undefined => {
  const ref = transcriptOf(key);
  const { branch, request } = ref ? foldOf(ref) : {};
  return request && request.branch === branch ? { label: request.label, url: request.url } : undefined;
};

const spentBy = (key: string): Map<string, number> => {
  const ref = transcriptOf(key);
  return new Map(ref ? WorkedAgents.of(ref).map((one) => [one.id, one.output]) : []);
};

const metaOf = (key: string, id: string): ReturnType<typeof WorkedAgents.metaOf> => {
  const ref = transcriptOf(key);
  return ref ? WorkedAgents.metaOf(ref, id) : {};
};

const sessionIdOf = (key: string): string | undefined => transcriptOf(key)?.id;

/** How long each turn of a conversation worked, on what, and what it cost. */
export const Worked = { metaOf, of, pullRequestOf, sessionIdOf, spentBy, totalOf };
