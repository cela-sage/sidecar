import { createSharedComposable } from "@vueuse/core";
import type { ComputedRef, Ref } from "vue";

export interface DockShell {
  isOpening: Ref<boolean>;
  open: () => Promise<void>;
  /** The sentence of what the dock was last refused, until the next press. */
  refused: ComputedRef<string | undefined>;
  tell: (work: Promise<string | undefined>) => Promise<void>;
}

const isFocusInDock = (): boolean => !!document.activeElement?.closest('[data-region="dock"]');

/**
 * Terminal never stands empty: with no tab it opens a shell. Once the last tab of either panel goes, the panel hides.
 * Only a panel the user opened takes the keyboard, so another project in front leaves it where it was.
 */
export const useDockShell = createSharedComposable((): DockShell => {
  const sidecar = $sidecar();
  const dock = $dock();
  const front = useFrontRun();
  const isOpening = ref(false);
  const said = ref<string>();

  const opening = async (start: () => Promise<void>): Promise<string | undefined> => {
    if (isOpening.value) return undefined;
    isOpening.value = true;
    const failed = await failureOf(start, (error) => failLine(error, "The terminal didn't open."));
    isOpening.value = false;
    return failed;
  };

  const tell = async (work: Promise<string | undefined>): Promise<void> => {
    said.value = undefined;
    said.value = await work;
  };

  const open = (): Promise<void> => tell(opening(() => dock.openShell(dock.front)));

  const fill = async (): Promise<void> => {
    await tell(opening(async () => dock.place(await dock.shellIn(dock.front))));
    if (said.value) dock.isOpen = false;
  };

  watch(
    [() => dock.isReady, () => dock.isOpen, () => dock.tool, () => dock.front.key],
    ([isReady, isOpen, tool], [wasReady, wasOpen, wasTool]) => {
      if (!isReady || !isOpen || sidecar.failure) return;
      dock.isQuiet = wasReady === isReady && wasOpen === isOpen && wasTool === tool && !isFocusInDock();
      if (tool === "terminal" && !dock.tabs.length) void fill();
    },
    { immediate: true },
  );

  watch([() => dock.front.key, () => dock.tool, () => dock.tabs.length], ([key, tool, now], [wasKey, wasTool, was]) => {
    if (key === wasKey && tool === wasTool && was && !now) dock.isOpen = false;
  });

  return { isOpening, open, refused: computed(() => said.value ?? front.refused.value), tell };
});
