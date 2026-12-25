import type { DrawnDiagram } from "~~/shared/types/diagram";

interface Shown {
  byline?: string;
  title: string;
}

export type Glance =
  | (Shown & { kind: "diagram"; diagram: DrawnDiagram })
  | (Shown & { kind: "picture" | "svg" | "video"; path: string; src: string });

export const $previewOverlay = defineStore(() => {
  const among = ref<Glance[]>([]);
  const at = ref(0);
  const glance = computed(() => among.value[at.value]);

  const open = (next: Glance): void => {
    openAmong([next], 0);
  };

  /** Opens one of several that were sent together, so the arrows go through the rest. */
  const openAmong = (list: Glance[], place: number): void => {
    among.value = list;
    at.value = place;
  };

  const step = (by: -1 | 1): void => {
    if (among.value[at.value + by]) at.value += by;
  };

  const close = (): void => {
    among.value = [];
  };

  return { among, at, close, glance, open, openAmong, step };
});
