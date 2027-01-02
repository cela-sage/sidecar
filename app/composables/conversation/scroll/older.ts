import { useElementVisibility } from "@vueuse/core";
import type { TemplateRef } from "vue";
import type { Conversation } from "../view.ts";

const NEAR_TOP_PX = 800;

export interface OlderPagesOptions {
  live: Conversation;
  scroller: TemplateRef<HTMLElement>;
  top: TemplateRef<HTMLElement>;
}

/** Reads earlier pages as the top comes near, which a chat shorter than its window is before it knows that there are any. */
export const useOlderPages = ({ live, scroller, top }: OlderPagesOptions): void => {
  const isNearTop = useElementVisibility(top, { scrollTarget: scroller, rootMargin: `${NEAR_TOP_PX}px 0px 0px 0px` });
  let isFilling = false;

  // The visibility flag lags a page behind, so each page waits for layout and measures again before asking for the next.
  const fill = async (): Promise<void> => {
    if (isFilling) return;
    isFilling = true;
    const stillNear = (): boolean => {
      const view = scroller.value?.getBoundingClientRect();
      const mark = top.value?.getBoundingClientRect();
      return !!view && !!mark && mark.bottom > view.top - NEAR_TOP_PX;
    };
    while (live.hasOlder.value && stillNear() && (await live.older())) await new Promise(requestAnimationFrame);
    isFilling = false;
  };

  watch([isNearTop, live.hasOlder], ([isNear, hasMore]) => {
    if (isNear && hasMore) void fill();
  });
};
