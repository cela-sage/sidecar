import { useIntervalFn } from "@vueuse/core";

/** The time, each second while something goes on. */
export const useClock = (isGoing: () => boolean): Ref<number> => {
  const now = ref(Date.now());
  const clock = useIntervalFn(() => (now.value = Date.now()), 1000, { immediate: false, immediateCallback: true });
  watch(isGoing, (is) => (is ? clock.resume() : clock.pause()), { immediate: true });
  return now;
};
