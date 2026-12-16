import { useResizeObserver } from "@vueuse/core";
import type { Ref, ShallowRef, WatchSource } from "vue";

const CARD_PX = 264;

export interface ColumnFitOptions {
  host: Readonly<ShallowRef<HTMLElement | null>>; // external contract
  columns: WatchSource;
}

export interface ColumnFit {
  width: Ref<number>;
  tail: Ref<number>;
}

// Folded columns are as wide as their head's text, so only the page can say how much room the full ones share, and a
// board that scrolls ends on that much padding, so its last view holds whole columns too.
export const useColumnFit = ({ host, columns }: ColumnFitOptions): ColumnFit => {
  const width = ref(CARD_PX);
  const tail = ref(0);

  const fit = (): void => {
    const el = host.value;
    if (!el) return;
    const gap = Number.parseFloat(getComputedStyle(el).columnGap) || 0;
    const all = [...el.children].filter((one): one is HTMLElement => one instanceof HTMLElement);
    const folded = all.filter((one) => one.dataset.empty === "true");
    const full = all.length - folded.length;
    if (!full) return;
    let room = el.clientWidth;
    for (const one of folded) room -= one.offsetWidth + gap;
    const shown = Math.max(1, Math.min(full, Math.floor((room + gap) / (CARD_PX + gap))));
    width.value = Math.max(CARD_PX, (room - (shown - 1) * gap) / shown);
    tail.value = shown < full ? Math.max(0, el.clientWidth - room - gap) : 0;
  };

  useResizeObserver(host, fit);
  watch(columns, fit, { flush: "post" });

  return { tail, width };
};
