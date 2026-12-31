import { useElementHover } from "@vueuse/core";
import type { MaybeRefOrGetter, Ref } from "vue";

/** What stands under the pointer keeps its place until the pointer leaves, so a press lands on what was read. */
export const useStill = <Shown>(
  now: () => Shown,
  target: MaybeRefOrGetter<HTMLElement | undefined>,
): Readonly<Ref<Shown>> => {
  const isPointed = useElementHover(target);
  const shown = shallowRef(now());
  watch([now, isPointed], ([next]) => {
    if (!isPointed.value) shown.value = next;
  });
  return shown;
};
