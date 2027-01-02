import type { useTemplateRef } from "vue";

export const useMarkedPost = (root: ReturnType<typeof useTemplateRef<HTMLElement>>): void => {
  const channel = $channel();
  const hold = useHeld();
  watch(
    () => channel.mark,
    (id) => {
      if (id) hold({ find: () => root.value?.querySelector(`[data-post="${id}"]`) ?? undefined });
    },
    { immediate: true },
  );
};
