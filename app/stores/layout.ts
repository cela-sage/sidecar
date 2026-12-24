// The window's own width stands in until the shell is measured, so nothing slides into place on the first frame.
export const $layout = defineStore(() => {
  const width = ref(window.innerWidth);
  const height = ref(window.innerHeight);
  const side = ref(0);
  const isFullScreen = ref(false);

  const sideCap = computed(() => {
    if (width.value < 1100) return 264;
    if (width.value < 1280) return 296;
    return undefined;
  });

  return { height, isFullScreen, side, sideCap, width };
});
