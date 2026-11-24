export const $face = defineStore(() => {
  const chrome = useChrome();
  const room = ref(0);

  const limit = computed(() => Math.max(Pane.sidebar.min, room.value - Pane.mainMin.x));

  const width = computed(() => {
    if (!chrome.view.current.value) return 0;
    const stored = chrome.view.width.value;
    return room.value ? Math.max(Pane.sidebar.min, Math.min(stored, limit.value)) : stored;
  });

  const size = computed({
    get: () => width.value,
    set: (next: number) => {
      chrome.view.width.value = next;
    },
  });

  return { limit, room, size, width };
});
