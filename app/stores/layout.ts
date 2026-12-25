// The lines beside the sidebar and between two panes are room neither pane gets.
const LINES = 2;

// `stageTop` is where a page starts under the islands. The window's own width stands in until the shell is measured, and the room beside the sidebar is worked out, so a pane opens to the width it keeps.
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
