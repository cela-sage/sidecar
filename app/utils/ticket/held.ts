import type { ArtifactMeta } from "~~/shared/types/artifact";
import type { ArtifactTask } from "~~/shared/types/workstream/state";

export interface Flight {
  id: number;
  next: (task: ArtifactTask) => ArtifactTask;
}

export interface Held {
  base: ArtifactMeta;
  flights: Flight[];
  stale: string[];
}

interface Holding {
  held?: Held;
  base: ArtifactMeta;
  row?: ArtifactMeta;
  flight: Flight;
}

interface Settling {
  held?: Held;
  row?: ArtifactMeta;
  meta: ArtifactMeta;
  id?: number;
}

interface Drafted {
  title: string;
  project: string;
  bug: boolean;
}

const stateOf = (row?: ArtifactMeta): string => (row ? JSON.stringify(row) : "");

const isHolding = (held: Held | undefined, row?: ArtifactMeta): held is Held => !!held?.stale.includes(stateOf(row));

const shown = ({ base, flights }: Held): ArtifactMeta => {
  if (!base.task) return base;
  let task = base.task;
  for (const one of flights) task = one.next(task);
  return { ...base, task };
};

const hold = ({ held, base, row, flight }: Holding): Held => ({
  base: held?.base ?? base,
  flights: [...(held?.flights ?? []), flight],
  stale: [...(held?.stale ?? []), stateOf(row)],
});

const without = (held: Held | undefined, id?: number): Flight[] => (held?.flights ?? []).filter((one) => one.id !== id);

const settle = ({ held, row, meta, id }: Settling): Held => ({
  base: meta,
  flights: without(held, id),
  stale: [...(held?.stale ?? []), stateOf(row), stateOf(meta)],
});

const refuse = (held: Held, id: number): Held => ({ ...held, flights: without(held, id) });

const draft = ({ title, project, bug }: Drafted): ArtifactMeta => ({
  slug: `draft-${crypto.randomUUID()}`,
  title,
  path: "",
  format: "md",
  kind: "document",
  task: { project, state: "backlog", ...(bug ? { bug: true } : {}) },
});

const overlay = (catalogue: ArtifactMeta[], held: Map<string, Held>): ArtifactMeta[] => {
  if (!held.size) return catalogue;
  const rows = catalogue.map((row) => {
    const one = held.get(row.slug);
    return isHolding(one, row) ? shown(one) : row;
  });
  const slugs = new Set(catalogue.map((row) => row.slug));
  const added = [...held.values()].filter((one) => !slugs.has(one.base.slug) && isHolding(one));
  return [...added.map(shown), ...rows];
};

export const TicketHeld = { draft, hold, overlay, refuse, settle };
