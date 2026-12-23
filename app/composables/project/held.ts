import { useTimeoutFn } from "@vueuse/core";
import type { Ref } from "vue";

/** What is open, held after it closes for as long as it takes to fold away, so it is never empty on its way. */
export const useHeld = <T>(open: () => T | undefined): Readonly<Ref<T | undefined>> => {
  const held = shallowRef(open());
  const { start, stop } = useTimeoutFn(
    () => (held.value = undefined),
    () => (Motion.isReduced() ? 0 : Motion.duration("travel")),
    { immediate: false },
  );
  const follow = (now: T | undefined): void => {
    if (!now) return start();
    stop();
    held.value = now;
  };
  watch(open, follow, { flush: "sync" });
  return held;
};
