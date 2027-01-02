import { clamp } from "es-toolkit";

export const FACES = ["artifacts", "review", "files", "history"] as const;
export type Face = (typeof FACES)[number];

// The code stands beside the chat there already, so of what an agent did only what it made opens over the chat.
const BESIDE_CODE: Face = "artifacts";

export const $face = defineStore(() => {
  const { last: before, picked, width: kept } = toRefs($saved().face);
  const faces = ref<Face[]>([]);
  const room = ref(0);
  const isPulled = ref(false);
  const actions = shallowRef<HTMLElement>();

  const ticket = $ticket();
  const current = computed(() => {
    const isShown = !ticket.hasChat || picked.value === BESIDE_CODE;
    return isShown ? faces.value.find((face) => face === picked.value) : undefined;
  });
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
    if (ticket.hasChat && face !== BESIDE_CODE) ticket.close();
    picked.value = face;
  };

  const close = (): void => {
    picked.value = "";
  };

  const open = (): void => {
    if (ticket.hasChat) return set(BESIDE_CODE);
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
