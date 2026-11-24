export const $face = defineStore(() => {
  const chrome = useChrome();
  const room = ref(0);
  const isPulled = ref(false);

  const isOpen = computed(() => !!chrome.view.current.value);
  const isCramped = computed(() => isOpen.value && !!room.value && room.value < Pane.mainMin.x + Pane.sidebar.min);
  const isFolded = computed(() => isOpen.value && (isPulled.value || isCramped.value));
  const limit = computed(() => Math.max(Pane.sidebar.min, room.value - Pane.mainMin.x));

  const width = computed(() => {
    if (!isOpen.value) return 0;
    if (isFolded.value) return room.value - Pane.stripe;
    const stored = chrome.view.width.value;
    return room.value ? Math.max(Pane.sidebar.min, Math.min(stored, limit.value)) : stored;
  });

  const size = computed({
    get: () => width.value,
    set: (next: number) => {
      chrome.view.width.value = next;
    },
  });

  watch(isOpen, (open) => {
    if (!open) isPulled.value = false;
  });

  const reveal = (): void => {
    if (!isFolded.value) return;
    if (isCramped.value) chrome.view.close();
    isPulled.value = false;
  };

  return { isCramped, isFolded, isPulled, limit, reveal, room, size, width };
});
