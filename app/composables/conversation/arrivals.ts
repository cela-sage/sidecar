import { useTimeoutFn } from "@vueuse/core";
import type { ComputedRef } from "vue";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";

const ARRIVING_MS = 1000;

export interface ArrivalsOptions {
  blocks: ComputedRef<ConversationBlock[]>;
  isAtEnd: () => boolean;
  isLoaded: () => boolean;
  key: ComputedRef<string>;
}

export interface Arrivals {
  isArriving: (turn: ConversationTurn) => boolean;
}

const wordsOf = ({ at, text }: ConversationTurn): string => `${at}:${text}`;

// History lands in one snapshot and stays still, and a settled answer replaces its narration's row, so text is known by its words.
export const useArrivals = ({ blocks, isAtEnd, isLoaded, key }: ArrivalsOptions): Arrivals => {
  const seen = new Set<string>();
  let isPrimed = false;
  const arriving = shallowRef(new Set<string>());
  const settled = useTimeoutFn(() => (arriving.value = new Set()), ARRIVING_MS, { immediate: false });

  watch(key, () => {
    seen.clear();
    isPrimed = false;
    arriving.value = new Set();
  });

  watch(blocks, (now) => {
    const fresh = now.flatMap((block) =>
      (block.kind === "said" || block.kind === "you") && !seen.has(wordsOf(block.turn)) ? [block.turn] : [],
    );
    for (const turn of fresh) seen.add(wordsOf(turn));
    if (isPrimed && fresh.length && isAtEnd()) {
      arriving.value = new Set(fresh.map(wordsOf));
      settled.start();
    }
    isPrimed ||= isLoaded();
  });

  return { isArriving: (turn) => arriving.value.has(wordsOf(turn)) };
};
