import { clamp } from "es-toolkit";
import type { ComputedRef, WritableComputedRef } from "vue";

export interface PageWidth {
  /** The window has no room for the talk and the page, so the page takes it all. */
  isCramped: ComputedRef<boolean>;
  limit: ComputedRef<number>;
  width: WritableComputedRef<number>;
}

/** How wide a page stands beside the talk about it, which is the width the pane in a chat was left at. */
export const usePageWidth = (): PageWidth => {
  const chrome = useChrome();
  const layout = $layout();

  const limit = computed(() => Math.max(Pane.sidebar.min, layout.room - Pane.mainMin.x));
  const isCramped = computed(() => layout.room < Pane.mainMin.x + Pane.sidebar.min);
  const width = computed({
    get: () => clamp(chrome.view.width.value, Pane.sidebar.min, limit.value),
    set: (next: number) => {
      chrome.view.width.value = next;
    },
  });

  return { isCramped, limit, width };
};
