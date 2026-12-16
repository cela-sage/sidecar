import { useResizeObserver } from "@vueuse/core";
import type { Ref, ShallowRef, WatchSource } from "vue";

const NARROWEST_PX = 264;
const WIDEST_PX = 340;

export interface ColumnFitOptions {
  host: Readonly<ShallowRef<HTMLElement | null>>; // external contract
  columns: WatchSource;
}

export interface ColumnFit {
  width: Ref<number>;
  span: Ref<number>;
}

// Every column keeps one width whatever it holds, so the columns share the board's room in whole columns between Ink's card and the widest, and past that the board scrolls.
export const useColumnFit = ({ host, columns }: ColumnFitOptions): ColumnFit => {
  const width = ref(NARROWEST_PX);
  const span = ref(0);

  const fit = (): void => {
    const el = host.value;
    const board = el?.parentElement;
    if (!el || !board) return;
    const count = el.children.length;
    if (!count) {
      span.value = 0;
      return;
    }
    const style = getComputedStyle(el);
    const gap = Number.parseFloat(style.columnGap) || 0;
    const whole = board.clientWidth - Number.parseFloat(style.marginLeft) - Number.parseFloat(style.marginRight);
    const shown = Math.max(1, Math.min(count, Math.floor((whole + gap) / (NARROWEST_PX + gap))));
    width.value = Math.min(WIDEST_PX, Math.max(NARROWEST_PX, (whole - (shown - 1) * gap) / shown));
    span.value = Math.min(whole, shown * width.value + (shown - 1) * gap);
  };

  useResizeObserver(() => host.value?.parentElement, fit);
  watch(columns, fit, { flush: "post" });

  return { span, width };
};
