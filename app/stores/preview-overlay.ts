import type { DrawnDiagram } from "~~/shared/types/diagram";

interface Shown {
  byline?: string;
  title: string;
}

export type Glance =
  | (Shown & { kind: "diagram"; diagram: DrawnDiagram })
  | (Shown & { kind: "page"; path?: string; src: string })
  | (Shown & { kind: "picture" | "svg"; path: string; src: string });

export const $previewOverlay = defineStore(() => {
  const glance = ref<Glance>();

  const open = (next: Glance): void => {
    glance.value = next;
  };

  const close = (): void => {
    glance.value = undefined;
  };

  return { close, glance, open };
});
