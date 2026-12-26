import type { WritableComputedRef } from "vue";
import type { PromptPanel } from "~/stores/command/forms";

export interface PromptPanels {
  close: () => void;
  isAnyOpen: ComputedRef<boolean>;
  isShown: (name: PromptPanel) => WritableComputedRef<boolean>;
}

/** What opens inside a prompt, one at a time, since two of them push the prompt out of a small window. */
export const usePromptPanels = (onOpen: () => void): PromptPanels => {
  const panel = ref<PromptPanel>();

  const isShown = (name: PromptPanel): WritableComputedRef<boolean> =>
    computed({
      get: () => panel.value === name,
      set: (open) => {
        if (open) onOpen();
        if (open || panel.value === name) panel.value = open ? name : undefined;
      },
    });

  const close = (): void => {
    panel.value = undefined;
  };

  return { close, isAnyOpen: computed(() => !!panel.value), isShown };
};
