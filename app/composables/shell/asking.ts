import type { Ref, ShallowRef } from "vue";
import type { ShellRun } from "~~/shared/types/shell";

export interface ShellAskingOptions {
  run: () => ShellRun | undefined;
  terminal: Readonly<ShallowRef<{ focus: () => Promise<void> } | null>>; // external contract
}

export interface ShellAsking {
  hasAsked: Ref<boolean>;
  isAsking: Ref<boolean>;
}

const isWriting = (): boolean => {
  const { activeElement } = document;
  if (!(activeElement instanceof HTMLElement) || activeElement === document.body) return false;
  return !activeElement.isContentEditable || !!activeElement.textContent?.trim();
};

/** A command that starts to ask takes the keys, unless the user is in the middle of writing somewhere else. */
export const useShellAsking = ({ run, terminal }: ShellAskingOptions): ShellAsking => {
  const isAsking = computed(() => run()?.state === "running" && !!run()?.isAsking);
  const hasAsked = ref(isAsking.value);

  watch(isAsking, async (now) => {
    if (!now) return;
    hasAsked.value = true;
    await nextTick();
    if (!isWriting()) await terminal.value?.focus();
  });

  return { hasAsked, isAsking };
};
