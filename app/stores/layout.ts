export const $layout = defineStore(() => {
  const width = ref(1440);
  const height = ref(900);
  const isFullScreen = ref(false);

  const sideCap = computed(() => {
    if (width.value < 1100) return 264;
    if (width.value < 1280) return 296;
    return undefined;
  });

  return { height, isFullScreen, sideCap, width };
});
