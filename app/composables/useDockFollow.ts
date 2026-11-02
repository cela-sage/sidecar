import type { ComputedRef, Ref } from "vue";
import type { DockProject } from "~/stores/dock";

export interface DockFollowing {
  canWake: ComputedRef<boolean>;
  isAttaching: ComputedRef<boolean>;
  isOpening: Ref<boolean>;
  openShell: () => Promise<void>;
  wake: () => Promise<void>;
}

export const useDockFollow = (front: ComputedRef<DockProject>): DockFollowing => {
  const route = useRoute();
  const sc = useSidecar();
  const dock = $dock();
  const chrome = useChrome();
  const isOpening = ref(false);
  const attaching = ref<string>();

  const session = computed(() => sc.sessions.value.find((one) => one.key === route.params.key));
  const theirs = computed(() => dock.tabsOf(front.value.key, "terminal"));
  const canWake = computed(() => DockFollow.canWake({ session: session.value, tabs: theirs.value }));

  const opening = async (open: () => Promise<void>): Promise<void> => {
    if (isOpening.value) return;
    isOpening.value = true;
    await open().finally(() => (isOpening.value = false));
  };

  const openShell = (): Promise<void> => opening(() => dock.openShell(front.value));

  const shellHere = (): Promise<void> => opening(async () => dock.place(await dock.shellIn(front.value)));

  const attach = async (key: string): Promise<void> => {
    attaching.value = key;
    const tab = await dock.follow(key).catch((error: unknown) => {
      chrome.toast(failReason(error) ?? "The terminal could not attach this conversation", "destructive");
      return undefined;
    });
    if (attaching.value === key) attaching.value = undefined;
    if (tab && session.value?.key === key) return dock.place(tab);
    if (!tab && !theirs.value.length) await shellHere();
  };

  const wake = async (): Promise<void> => {
    const key = session.value?.key;
    if (!key) return;
    attaching.value = key;
    await dock
      .attach(key)
      .catch((error: unknown) => chrome.toast(failReason(error) ?? "It did not wake", "destructive"))
      .finally(() => (attaching.value = undefined));
  };

  const enter = (): void => {
    const door = DockFollow.doorOf({ session: session.value, tabs: theirs.value });
    if (door.kind === "show") dock.show(door.tab);
    if (door.kind === "attach") void attach(door.key);
    if (door.kind === "shell") void shellHere();
  };

  watch(
    () => [dock.isReady, dock.isOpen, dock.tool, session.value?.key, session.value?.presence] as const,
    ([isReady, isOpen, tool], before) => {
      if (!isReady || !isOpen) return;
      const isOpened = before?.[0] !== isReady || before?.[1] !== isOpen || before?.[2] !== tool;
      dock.isQuiet = !isOpened && !document.activeElement?.closest('[data-region="dock"]');
      if (tool === "terminal") enter();
    },
    { immediate: true },
  );

  const leaving = computed(() =>
    dock.isReady ? DockFollow.leaving({ session: session.value, tabs: dock.tabs, isOpen: dock.isOpen }) : [],
  );

  watch(
    leaving,
    (tabs) => {
      for (const tab of tabs) void dock.letGo(tab);
    },
    { immediate: true },
  );

  return { canWake, isAttaching: computed(() => !!attaching.value), isOpening, openShell, wake };
};
