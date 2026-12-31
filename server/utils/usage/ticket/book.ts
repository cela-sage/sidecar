import { isEqual, sumBy } from "es-toolkit";
import z from "zod";
import type { ArtifactMeta } from "../../../../shared/types/artifact.ts";
import type { TicketCost, TicketSpender } from "../../../../shared/types/workstream/cost.ts";
import type { ArtifactTask } from "../../../../shared/types/workstream/state.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { Documents } from "../../../db/documents.ts";
import { Moves } from "../../conversation/list/move.ts";

const Turn = z.object({ at: z.number(), until: z.number(), usd: z.number() });
const Work = z.object({ name: z.string(), turns: z.array(Turn) });
const Works = z.record(z.string(), Work);

export type CostTurn = z.infer<typeof Turn>;
type Work = z.infer<typeof Work>;
type Works = z.infer<typeof Works>;

export interface CostKeepOptions extends Work {
  ticket: ArtifactTask;
  key: string;
}

const KIND = "ticket-work";

const worksOf = (id: string): Works => Documents.get({ kind: KIND, key: id, schema: Works }) ?? {};

const keep = ({ ticket: { id }, key, name, turns }: CostKeepOptions): boolean => {
  if (!id || !turns.length) return false;
  const works = worksOf(id);
  const work = { name, turns };
  if (isEqual(works[key], work)) return false;
  Documents.put({ kind: KIND, key: id, value: { ...works, [key]: work } });
  return true;
};

// Agents work side by side, so an hour that two of them share is one hour of the ticket.
const spanOf = (turns: CostTurn[]): number => {
  let ms = 0;
  let reached = 0;
  for (const { at, until } of turns.toSorted((a, b) => a.at - b.at)) {
    ms += Math.max(0, until - Math.max(at, reached));
    reached = Math.max(reached, until);
  }
  return ms;
};

const costOf = (tasks: ArtifactTask[]): TicketCost | undefined => {
  const works = tasks
    .flatMap(({ id, was = [] }) => [...was, ...(id ? [id] : [])])
    .flatMap((id) => Object.entries(worksOf(id)));
  if (!works.length) return undefined;
  const latest = Moves.follow();
  const spenders = Map.groupBy(works, ([key]) => latest(key));
  const agents = [...spenders.values()].map((held): TicketSpender => ({
    name: held.at(-1)?.[1].name ?? "",
    usd: sumBy(held, ([, { turns }]) => sumBy(turns, ({ usd }) => usd)),
  }));
  return {
    usd: sumBy(agents, ({ usd }) => usd),
    ms: spanOf(works.flatMap(([, { turns }]) => turns)),
    agents: agents.toSorted((a, b) => b.usd - a.usd),
  };
};

const withCosts = (listed: ArtifactMeta[]): ArtifactMeta[] => {
  const tickets = listed.flatMap(({ slug, task }) => (task && Workstreams.isTicket(task) ? [{ slug, task }] : []));
  const parts = Map.groupBy(tickets, ({ task }) => task.parent);
  return listed.map((meta) => {
    const { slug, task } = meta;
    if (!task || !Workstreams.isTicket(task) || !Workstreams.closes(task.state)) return meta;
    const cost = costOf([task, ...(parts.get(slug) ?? []).map((part) => part.task)]);
    return { ...meta, ...filled({ cost }) };
  });
};

export const CostBook = { keep, withCosts };
