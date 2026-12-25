import { useLocalStorage } from "@vueuse/core";
import { clamp } from "es-toolkit";

export const FACES = ["artifacts", "review", "files", "history"] as const;
export type Face = (typeof FACES)[number];

/** The pane beside a conversation, where `last` is the face it still shows while it closes and `kept` the width the user left it at. */
export const $face = defineStore(() => {
  const picked = useLocalStorage("sc:sidebar-face", "");
  const before = useLocalStorage<Face>("sc:sidebar-last", "artifacts");
  const kept = useLocalStorage("sc:sidebar", Pane.sidebar.initial);
  const faces = ref<Face[]>([]);
  const room = ref(0);
  const isPulled = ref(false);
  const actions = shallowRef<HTMLElement>();

  const current = computed(() => faces.value.find((face) => face === picked.value));
  const last = computed(() => current.value ?? before.value);

  const isOpen = computed(() => !!current.value);
  const isCramped = computed(() => isOpen.value && !!room.value && room.value < Pane.mainMin.x + Pane.sidebar.min);
  const isFolded = computed(() => isOpen.value && (isPulled.value || isCramped.value));
  const limit = computed(() => Math.max(Pane.sidebar.min, room.value - Pane.mainMin.x));

  const width = computed(() => {
    if (!isOpen.value || !room.value) return 0;
    if (isFolded.value) return room.value;
    return clamp(kept.value, Pane.sidebar.min, limit.value);
  });

  const size = computed({
    get: () => width.value,
    set: (next: number) => {
      kept.value = next;
    },
  });

  const isDocked = computed(() => width.value >= Pane.sidebar.dock);

  watch(
    current,
    (face) => {
      if (face) before.value = face;
      else isPulled.value = false;
    },
    { immediate: true },
  );

  const set = (face: Face): void => {
    picked.value = face;
  };

  const close = (): void => {
    picked.value = "";
  };

  /** Opens the face that was last open. */
  const open = (): void => {
    picked.value = faces.value.find((face) => face === before.value) ?? faces.value[0] ?? "";
  };

  const toggle = (face: Face): void => {
    picked.value = current.value === face ? "" : face;
  };

  const reveal = (): void => {
    if (!isFolded.value) return;
    if (isCramped.value) close();
    isPulled.value = false;
  };

  return {
    actions,
    close,
    current,
    faces,
    isCramped,
    isDocked,
    isFolded,
    isOpen,
    isPulled,
    kept,
    last,
    limit,
    open,
    reveal,
    room,
    set,
    size,
    toggle,
    width,
  };
});
