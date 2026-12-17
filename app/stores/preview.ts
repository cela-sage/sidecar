import { useLocalStorage } from "@vueuse/core";
import type { DrawnDiagram } from "~~/shared/types/diagram";

// Review starts on the diff, because its hunks are what get approved there.
export const $preview = defineStore(() => {
  const inFiles = useLocalStorage("sc:preview:files", true);
  const inReview = useLocalStorage("sc:preview:review", false);
  const isSynced = useLocalStorage("sc:preview:synced", true);

  return { inFiles, inReview, isSynced };
});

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
