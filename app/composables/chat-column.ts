import type { TemplateRef } from "vue";
import { usePassageMarks } from "./passage-marks.ts";

export interface ChatColumnOptions {
  column: TemplateRef<HTMLElement>;
  keyOf: () => string | undefined;
  scroller: TemplateRef<HTMLElement>;
}

export interface ChatColumn {
  isAtEnd: () => boolean;
}

// A glide keeps its first end, so it goes to where your words land once they are laid out.
export const useChatColumn = ({ column, keyOf, scroller }: ChatColumnOptions): ChatColumn => {
  const { delivery } = $composer();
  usePassageMarks({ column, keyOf });

  watch(
    () => delivery.sent.filter(({ key }) => key === keyOf()).length,
    (now, before) => {
      if (now > before) scroller.value?.scrollTo({ top: 0, behavior: Motion.isReduced() ? "auto" : "smooth" });
    },
    { flush: "post" },
  );

  return { isAtEnd: () => Math.abs(scroller.value?.scrollTop ?? 0) < 1 };
};
