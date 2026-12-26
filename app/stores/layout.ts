const LINES = 2;

export const $layout = defineStore(() => {
  const width = ref(window.innerWidth);
  const height = ref(window.innerHeight);
  const side = ref(0);
  const stageTop = ref(0);
  const isFullScreen = ref(false);

  const sideCap = computed(() => {
    if (width.value < 1100) return 264;
    if (width.value < 1280) return 296;
    return undefined;
  });

  const room = computed(() => width.value - side.value - LINES);

  return { height, isFullScreen, room, side, sideCap, stageTop, width };
});
