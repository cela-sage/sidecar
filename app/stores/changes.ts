import { TicketHeld, type Held } from "~/utils/ticket/held";
import type { ArtifactMeta } from "~~/shared/types/artifact";
import type { TaskChanged } from "~~/shared/types/desk";
import type { ArtifactTask } from "~~/shared/types/task";

const HELD_MS = 10_000;

export interface TicketChange {
  slug: string;
  next: (task: ArtifactTask) => ArtifactTask;
  send: () => Promise<TaskChanged | undefined>;
}

export const $changes = defineStore(() => {
  const sc = useSidecar();
  const held = reactive(new Map<string, Held>());

  const listed = computed((): ArtifactMeta[] => TicketHeld.overlay(sc.catalogue.value, held));

  const keep = (shown: ArtifactMeta): void => {
    const row = sc.catalogue.value.find((one) => one.slug === shown.slug);
    held.set(shown.slug, TicketHeld.hold({ held: held.get(shown.slug), row, shown }));
  };

  const drop = (at: string): void => {
    held.delete(at);
  };

  const land = (meta: ArtifactMeta): void => {
    const at = meta.slug;
    const rows = sc.catalogue.value;
    const row = rows.find((one) => one.slug === at);
    const settled = TicketHeld.settle({ held: held.get(at), row, shown: meta });
    held.set(at, settled);
    sc.catalogue.value = row ? rows.map((one) => (one.slug === at ? meta : one)) : [meta, ...rows];
    if (settled.flying) return;
    setTimeout(() => {
      if (!held.get(at)?.flying) drop(at);
    }, HELD_MS);
  };

  const change = async ({ slug: at, next, send }: TicketChange): Promise<void> => {
    const row = listed.value.find((one) => one.slug === at);
    if (row?.task) keep({ ...row, task: next(row.task) });
    const answer = await send();
    if (answer) return land(answer.meta);
    const one = held.get(at);
    if (row && one && one.flying > 1) held.set(at, TicketHeld.revert(one, row));
    else drop(at);
  };

  return { change, drop, keep, land, listed };
});
