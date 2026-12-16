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
  tail: Ref<number>;
}

// Folded heads take their text's width, so only the page knows the room, and the end padding keeps the last view whole.
export const useColumnFit = ({ host, columns }: ColumnFitOptions): ColumnFit => {
  const width = ref(NARROWEST_PX);
  const span = ref(0);
  const tail = ref(0);

  const fit = (): void => {
    const el = host.value;
    const board = el?.parentElement;
    if (!el || !board) return;
    const style = getComputedStyle(el);
    const gap = Number.parseFloat(style.columnGap) || 0;
    const all = [...el.children].filter((one): one is HTMLElement => one instanceof HTMLElement);
    const folded = all.filter((one) => one.dataset.empty === "true");
    const full = all.length - folded.length;
    const whole = board.clientWidth - Number.parseFloat(style.marginLeft) - Number.parseFloat(style.marginRight);
    let folds = 0;
    for (const one of folded) folds += one.offsetWidth + gap;
    if (!full) {
      span.value = 0;
      tail.value = 0;
      return;
    }
    const room = whole - folds;
    const shown = Math.max(1, Math.min(full, Math.floor((room + gap) / (NARROWEST_PX + gap))));
    width.value = Math.min(WIDEST_PX, Math.max(NARROWEST_PX, (room - (shown - 1) * gap) / shown));
    span.value = Math.min(whole, folds + shown * width.value + (shown - 1) * gap);
    tail.value = shown < full ? folds : 0;
  };

  useResizeObserver(() => host.value?.parentElement, fit);
  watch(columns, fit, { flush: "post" });

  return { span, tail, width };
};
