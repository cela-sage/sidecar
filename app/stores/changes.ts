import { TicketHeld, type Held } from "~/utils/ticket/held";
import type { ArtifactMeta } from "~~/shared/types/artifact";
import type { TaskChanged } from "~~/shared/types/desk";
import type { ArtifactTask } from "~~/shared/types/workstream/state";

const HELD_MS = 10_000;

export interface TicketChange {
  slug: string;
  next: (task: ArtifactTask) => ArtifactTask;
  send: () => Promise<TaskChanged>;
}

interface Flying {
  base: ArtifactMeta;
  row?: ArtifactMeta;
  next: TicketChange["next"];
}

export const $changes = defineStore(() => {
  const sidecar = $sidecar();
  const held = reactive(new Map<string, Held>());
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  let flown = 0;

  const listed = computed((): ArtifactMeta[] => TicketHeld.overlay(sidecar.catalogue, held));

  const fly = ({ base, row, next }: Flying): number => {
    const id = ++flown;
    clearTimeout(timers.get(base.slug));
    held.set(base.slug, TicketHeld.hold({ held: held.get(base.slug), base, row, flight: { id, next } }));
    return id;
  };

  const keep = (shown: ArtifactMeta): void => {
    fly({ base: shown, next: (task) => task });
  };

  const drop = (at: string): void => {
    clearTimeout(timers.get(at));
    held.delete(at);
  };

  const release = (at: string): void => {
    const one = held.get(at);
    if (!one || one.flights.length) return;
    clearTimeout(timers.get(at));
    timers.set(
      at,
      setTimeout(() => drop(at), HELD_MS),
    );
  };

  const land = (meta: ArtifactMeta, id?: number): void => {
    const at = meta.slug;
    const rows = sidecar.catalogue;
    const row = sidecar.metaOf(at);
    held.set(at, TicketHeld.settle({ held: held.get(at), row, meta, id }));
    sidecar.catalogue = row ? rows.map((one) => (one.slug === at ? meta : one)) : [meta, ...rows];
    release(at);
  };

  const refuse = (at: string, id: number): void => {
    const one = held.get(at);
    if (one) held.set(at, TicketHeld.refuse(one, id));
    release(at);
  };

  const change = async ({ slug: at, next, send }: TicketChange): Promise<void> => {
    const row = sidecar.metaOf(at);
    const id = row?.task ? fly({ base: row, row, next }) : 0;
    try {
      land((await send()).meta, id);
    } catch (error) {
      refuse(at, id);
      throw error;
    }
  };

  return { change, drop, keep, land, listed };
});
