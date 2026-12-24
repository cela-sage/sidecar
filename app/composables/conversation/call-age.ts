import { useTimeoutFn } from "@vueuse/core";
import type { Ref } from "vue";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";

const LONG_MS = 10_000;

export interface CallAge {
  isLong: Ref<boolean>;
  open: (call: ConversationTurn) => void;
  follow: (turn: ConversationTurn) => void;
  close: (ref: string) => void;
  reset: () => void;
}

/** Whether the call an agent is on has run for long, timed from the call's own start and stopped by its result. */
export const useCallAge = (): CallAge => {
  const isLong = ref(false);
  const leftMs = ref(0);
  const ageing = useTimeoutFn(() => void (isLong.value = true), leftMs, { immediate: false });
  const begun = new Map<string, number>();
  let followed: string | undefined;

  const open = ({ ref: call, at }: ConversationTurn): void => {
    if (call) begun.set(call, at);
  };

  const follow = ({ ref: call, bg }: ConversationTurn): void => {
    followed = call;
    ageing.stop();
    isLong.value = !!bg;
    const since = call ? begun.get(call) : undefined;
    if (isLong.value || !since) return;
    leftMs.value = Math.max(0, since + LONG_MS - Date.now());
    ageing.start();
  };

  // A call that ran two minutes was long, so its end leaves that standing.
  const close = (call: string): void => {
    begun.delete(call);
    if (call === followed) ageing.stop();
  };

  const reset = (): void => {
    followed = undefined;
    isLong.value = false;
    begun.clear();
    ageing.stop();
  };

  return { isLong, open, follow, close, reset };
};
