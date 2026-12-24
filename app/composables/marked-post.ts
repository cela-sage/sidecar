import type { useTemplateRef } from "vue";

/** Brings the post a link or a search names into view in the pane that draws it. */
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
