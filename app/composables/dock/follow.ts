import { useEventListener } from "@vueuse/core";
import type { ComputedRef, Ref } from "vue";
import type { LiveSession } from "~~/shared/types/conversation/status";
import type { MaybeComputed } from "~/composables/conversation/list";
import type { DockProject } from "~/stores/dock";
import type { DockOffer } from "~/utils/dock";

export interface DockFollowing {
  accept: () => Promise<void>;
  failure: Ref<string | undefined>;
  isAttaching: ComputedRef<boolean>;
  isOpening: Ref<boolean>;
  offer: MaybeComputed<DockOffer>;
  openShell: () => Promise<void>;
  session: MaybeComputed<LiveSession>;
}

// Separate sources compare by value, because a getter's fresh array fires on every poll and presence must move no tool, tab or keyboard.
export const useDockFollow = (front: ComputedRef<DockProject>): DockFollowing => {
  const route = useRoute();
  const sc = useSidecar();
  const dock = $dock();
  const isOpening = ref(false);
  const failure = ref<string>();
  const attaching = ref<string>();

  const session = computed(() => sc.sessions.value.find((one) => one.key === route.params.key));
  const claudes = computed(() => dock.tabsOf(dock.projectOf(String(route.params.key ?? "")).key, "claude"));
  const offer = computed(() => DockFollow.offerOf({ session: session.value, tabs: claudes.value }));

  const opening = async (open: () => Promise<void>): Promise<void> => {
    if (isOpening.value) return;
    isOpening.value = true;
    await open().finally(() => (isOpening.value = false));
  };

  const openShell = (): Promise<void> => opening(() => dock.openShell(front.value));

  const shellHere = (): Promise<void> => opening(async () => dock.place(await dock.shellIn(front.value)));

  const attach = async (key: string): Promise<void> => {
    attaching.value = key;
    failure.value = undefined;
    const tab = await dock.follow(key).catch((error: unknown) => {
      failure.value = failLine(error, "Claude could not attach this conversation.");
      return undefined;
    });
    if (attaching.value === key) attaching.value = undefined;
    if (tab && session.value?.key === key) dock.place(tab);
  };

  const wake = async (key: string): Promise<void> => {
    attaching.value = key;
    failure.value = undefined;
    await dock
      .attach(key)
      .catch((error: unknown) => {
        failure.value = failLine(error, "It did not wake.");
      })
      .finally(() => (attaching.value = undefined));
  };

  const accept = async (): Promise<void> => {
    const key = session.value?.key;
    if (!key) return;
    dock.isQuiet = false;
    await (offer.value === "wake" ? wake(key) : attach(key));
  };

  const enter = (): void => {
    if (dock.tool === "terminal" && !dock.tabsOf(front.value.key, "terminal").length) void shellHere();
    if (dock.tool !== "claude") return;
    const door = DockFollow.doorOf({ session: session.value, tabs: claudes.value });
    if (door.kind === "show") dock.show(door.tab);
    if (door.kind === "attach") void attach(door.key);
  };

  const isDown = computed(() => !!sc.failure.value);
  const isFocusInDock = (): boolean => !!document.activeElement?.closest('[data-region="dock"]');

  watch(
    [() => dock.isReady, () => dock.isOpen, () => dock.tool, () => session.value?.key, () => front.value.key],
    ([isReady, isOpen, tool, , project], [wasReady, wasOpen, wasTool, , wasProject]) => {
      if (!isReady || !isOpen || isDown.value) return;
      const isOpened = wasReady !== isReady || wasOpen !== isOpen || wasTool !== tool;
      dock.isQuiet = !isOpened && !isFocusInDock();
      if (isOpened || tool === "claude" || project !== wasProject) enter();
    },
    { immediate: true },
  );

  let wasInDock = false;
  // A dying tab takes the focus with it before the page knows the server went down, so this keeps where focus last landed.
  const rememberFocus = (): void => {
    wasInDock = isFocusInDock();
  };
  useEventListener(document, "focusin", rememberFocus);

  // A restart ends every tab behind the cover while the panel stays mounted, and a tab still standing means the server never went away.
  const recover = async (down: boolean): Promise<void> => {
    if (down || session.value?.presence !== "online" || !dock.isOpen) return;
    await dock.load();
    if (dock.tabsOf(front.value.key, dock.tool).length) return;
    dock.isQuiet = !wasInDock;
    enter();
  };
  watch(isDown, recover);

  const leaving = computed(() =>
    dock.isReady
      ? DockFollow.leaving({
          session: session.value,
          tabs: dock.tabs,
          isOpen: dock.isOpen,
          thisWindow: dock.thisWindow,
        })
      : [],
  );

  watch(
    leaving,
    (tabs) => {
      for (const tab of tabs) void dock.letGo(tab);
    },
    { immediate: true },
  );

  return { accept, failure, isAttaching: computed(() => !!attaching.value), isOpening, offer, openShell, session };
};
