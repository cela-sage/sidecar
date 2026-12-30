import type { Ref } from "vue";

export const $rail = defineStore(() => {
  const isOver = ref(false);
  const menus = ref(0);
  const isHeld = computed(() => isOver.value || menus.value > 0);

  const isReachedByKeys = (): boolean =>
    !!document.activeElement?.matches('[data-region="workspace-tree"] :focus-visible');

  /** A menu stands in the body, outside the sidebar it opened from, so it holds the sidebar for as long as it is open. */
  const holdFor = (isOpen: Ref<boolean>): void => {
    watch(
      isOpen,
      (open, _, onCleanup) => {
        if (!open || !(isHeld.value || isReachedByKeys())) return;
        menus.value++;
        onCleanup(() => menus.value--);
      },
      { immediate: true },
    );
  };

  return { holdFor, isHeld, isOver };
});
