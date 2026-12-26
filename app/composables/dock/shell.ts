import type { Ref } from "vue";

export interface DockShell {
  isOpening: Ref<boolean>;
  /** Opens one the user asked for, and answers with a sentence where it was refused. */
  open: () => Promise<string | undefined>;
}

const isFocusInDock = (): boolean => !!document.activeElement?.closest('[data-region="dock"]');

/**
 * The panel never stands empty: with no tab it opens a shell, and once its last tab goes it hides.
 * Only a panel the user opened takes the keyboard, so another project in front leaves it where it was.
 */
export const useDockShell = (): DockShell => {
  const sidecar = $sidecar();
  const dock = $dock();
  const isOpening = ref(false);
  const count = computed(() => dock.tabsOf(dock.front.key).length);

  const opening = async (start: () => Promise<void>): Promise<string | undefined> => {
    if (isOpening.value) return undefined;
    isOpening.value = true;
    const failed = await failureOf(start, (error) => failLine(error, "The terminal didn't open."));
    isOpening.value = false;
    return failed;
  };

  const open = (): Promise<string | undefined> => opening(() => dock.openShell(dock.front));

  const fill = async (): Promise<void> => {
    if (await opening(async () => dock.place(await dock.shellIn(dock.front)))) dock.isOpen = false;
  };

  watch(
    [() => dock.isReady, () => dock.isOpen, () => dock.front.key],
    ([isReady, isOpen], [wasReady, wasOpen]) => {
      if (!isReady || !isOpen || sidecar.failure) return;
      dock.isQuiet = wasReady === isReady && wasOpen === isOpen && !isFocusInDock();
      if (!count.value) void fill();
    },
    { immediate: true },
  );

  watch([() => dock.front.key, count], ([project, now], [before, was]) => {
    if (project === before && was && !now) dock.isOpen = false;
  });

  return { isOpening, open };
};
