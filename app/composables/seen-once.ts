import { useIntersectionObserver, type MaybeComputedElementRef } from "@vueuse/core";
import type { Ref } from "vue";

// vueuse's own `once` stops on the first change after mount, so an element in view at mount reads unseen once scrolled away.
export const useSeenOnce = (target: MaybeComputedElementRef): Readonly<Ref<boolean>> => {
  const isSeen = shallowRef(false);
  const { stop } = useIntersectionObserver(target, (entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    isSeen.value = true;
    stop();
  });
  return isSeen;
};
