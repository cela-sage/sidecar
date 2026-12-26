import { useElementSize, useEventListener } from "@vueuse/core";
import type { TemplateRef } from "vue";

export interface TallChatOptions {
  column: TemplateRef<HTMLElement>;
  lastOf: () => string | undefined;
  most: () => number;
  scroller: TemplateRef<HTMLElement>;
}

export interface TallChat {
  height: Readonly<Ref<number | undefined>>;
}

export const useTallChat = ({ column, lastOf, most, scroller }: TallChatOptions): TallChat => {
  const chief = $chief();
  const height = ref<number>();
  const { height: whole } = useElementSize(column, undefined, { box: "border-box" });
  const dock = (): HTMLElement | undefined =>
    scroller.value?.closest<HTMLElement>('[data-region="composer-dock"]') ?? undefined;
  let hour = 0;

  const grow = (by: number): boolean => {
    if (!height.value) {
      hour = scroller.value?.offsetHeight ?? 0;
      height.value = hour;
      chief.recall();
    }
    const room = Math.min(whole.value, most());
    if (height.value >= room) return false;
    height.value = Math.min(room, height.value + by);
    return true;
  };

  const shrink = (by: number): boolean => {
    if (!height.value || Math.abs(scroller.value?.scrollTop ?? 0) >= 1) return false;
    height.value = Math.max(hour, height.value - by);
    if (height.value === hour) {
      height.value = undefined;
      chief.settle();
    }
    return true;
  };

  // A list open in the prompt keeps its own wheel.
  const isElsewhere = ({ target }: WheelEvent): boolean => {
    const nearest = target instanceof Element ? scrollerOf(target) : undefined;
    return !!nearest && nearest !== scroller.value && !!dock()?.contains(nearest);
  };

  useEventListener(
    dock,
    "wheel",
    (event: WheelEvent) => {
      if (!event.deltaY || isElsewhere(event)) return;
      if (event.deltaY < 0 ? grow(-event.deltaY) : shrink(event.deltaY)) event.preventDefault();
    },
    { passive: false },
  );

  watch(
    lastOf,
    () => {
      if (!height.value) return;
      const more = Math.max(0, (column.value?.offsetHeight ?? 0) - whole.value);
      hour += more;
      height.value = Math.min(most(), height.value + more);
    },
    { flush: "post" },
  );

  const settle = (): void => {
    height.value = undefined;
    scroller.value?.scrollTo({ top: 0 });
    chief.settle();
  };
  watch(
    () => chief.place,
    (place) => place === "home" && settle(),
    { flush: "sync" },
  );
  onScopeDispose(chief.settle);

  return { height };
};
