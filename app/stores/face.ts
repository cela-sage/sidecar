import { clamp } from "es-toolkit";

export const $face = defineStore(() => {
  const chrome = useChrome();
  const room = ref(0);
  const isPulled = ref(false);
  const actions = shallowRef<HTMLElement>();

  const isOpen = computed(() => !!chrome.view.current.value);
  const isCramped = computed(() => isOpen.value && !!room.value && room.value < Pane.mainMin.x + Pane.sidebar.min);
  const isFolded = computed(() => isOpen.value && (isPulled.value || isCramped.value));
  const limit = computed(() => Math.max(Pane.sidebar.min, room.value - Pane.mainMin.x));

  const width = computed(() => {
    if (!isOpen.value || !room.value) return 0;
    if (isFolded.value) return room.value;
    return clamp(chrome.view.width.value, Pane.sidebar.min, limit.value);
  });

  const size = computed({
    get: () => width.value,
    set: (next: number) => {
      chrome.view.width.value = next;
    },
  });

  const isDocked = computed(() => width.value >= Pane.sidebar.dock);

  watch(isOpen, (open) => {
    if (!open) isPulled.value = false;
  });

  const reveal = (): void => {
    if (!isFolded.value) return;
    if (isCramped.value) chrome.view.close();
    isPulled.value = false;
  };

  return { actions, isCramped, isDocked, isFolded, isOpen, isPulled, limit, reveal, room, size, width };
});
