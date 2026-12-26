import type { useTemplateRef } from "vue";

export const useMarkedPost = (root: ReturnType<typeof useTemplateRef<HTMLElement>>): void => {
  const channel = $channel();
  watch(
    () => channel.mark,
    async (id) => {
      if (!id) return;
      await nextTick();
      root.value?.querySelector(`[data-post="${id}"]`)?.scrollIntoView({ block: "center" });
    },
    { immediate: true },
  );
};
