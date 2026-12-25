import type { TemplateRef } from "vue";
import { usePassageMarks } from "./passage-marks.ts";

export interface ChatColumnOptions {
  column: TemplateRef<HTMLElement>;
  /** The chat that stands in it. */
  keyOf: () => string | undefined;
  /** Reversed, so its end is at 0 and the newest words stay in view as the chat grows. */
  scroller: TemplateRef<HTMLElement>;
}

export interface ChatColumn {
  isAtEnd: () => boolean;
}

// It goes to where your words land once they are laid out, because a glide keeps its first end.
/** What every scrolling chat does: it follows the words you send, and lights the passages your next message answers. */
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
