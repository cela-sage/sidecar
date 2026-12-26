import { clamp } from "es-toolkit";
import type { ComputedRef, WritableComputedRef } from "vue";

export interface PageWidth {
  isCramped: ComputedRef<boolean>;
  limit: ComputedRef<number>;
  width: WritableComputedRef<number>;
}

export const usePageWidth = (): PageWidth => {
  const stage = $face();
  const layout = $layout();

  const limit = computed(() => Math.max(Pane.sidebar.min, layout.room - Pane.mainMin.x));
  const isCramped = computed(() => layout.room < Pane.mainMin.x + Pane.sidebar.min);
  const width = computed({
    get: () => clamp(stage.kept, Pane.sidebar.min, limit.value),
    set: (next: number) => {
      stage.kept = next;
    },
  });

  return { isCramped, limit, width };
};
