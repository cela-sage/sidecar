import type { ArtifactMeta } from "~~/shared/types/artifact";

export interface Held {
  flying: number;
  shown: ArtifactMeta;
  stale: string[];
}

interface Holding {
  held?: Held;
  row?: ArtifactMeta;
  shown: ArtifactMeta;
}

interface Drafted {
  title: string;
  project: string;
  bug: boolean;
}

const stateOf = (row?: ArtifactMeta): string => (row ? JSON.stringify(row) : "");

const isHolding = (held: Held | undefined, row?: ArtifactMeta): held is Held => !!held?.stale.includes(stateOf(row));

const hold = ({ held, row, shown }: Holding): Held => ({
  flying: (held?.flying ?? 0) + 1,
  shown,
  stale: [...(held?.stale ?? []), stateOf(row)],
});

const settle = ({ held, row, shown }: Holding): Held => {
  const flying = Math.max(0, (held?.flying ?? 0) - 1);
  return {
    flying,
    shown: held && flying ? held.shown : shown,
    stale: [...(held?.stale ?? []), stateOf(row), stateOf(shown)],
  };
};

const revert = (held: Held, prior: ArtifactMeta): Held => ({ ...held, flying: held.flying - 1, shown: prior });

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
    return isHolding(one, row) ? one.shown : row;
  });
  const slugs = new Set(catalogue.map((row) => row.slug));
  const added = [...held.values()].filter((one) => !slugs.has(one.shown.slug) && isHolding(one));
  return [...added.map((one) => one.shown), ...rows];
};

export const TicketHeld = { draft, hold, overlay, revert, settle };
