import { clamp } from "es-toolkit";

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
  const isChatFitting = computed(() => width.value >= Pane.chat.beside + Pane.chat.min + Pane.strip);
  const chatMost = computed(() => Math.max(Pane.chat.min, room.value - Pane.chat.beside));
  const chatWidth = computed(() => clamp($saved().code.chatWidth, Pane.chat.min, chatMost.value));

  return { chatMost, chatWidth, height, isChatFitting, isFullScreen, room, side, sideCap, stageTop, width };
});
