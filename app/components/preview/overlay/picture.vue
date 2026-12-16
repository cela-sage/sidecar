<script lang="ts" setup>
import { useWindowSize } from "@vueuse/core";
import type { Point } from "~/utils/preview/picture";
import { Zoom } from "~~/shared/utils/zoom";

const DRAG_SLOP = 3;
const VECTOR_FALLBACK = { height: 480, width: 640 };

const { isSvg = false, src, title } = defineProps<{ isSvg?: boolean; src: string; title: string }>();
const zoom = defineModel<number>("zoom", { required: true });
const emit = defineEmits<{ dismiss: [] }>();

const room = useWindowSize();
const natural = ref({ height: 0, width: 0 });
const pan = ref<Point>({ x: 0, y: 0 });
const isLoaded = ref(false);
const isBroken = ref(false);
const isDragging = ref(false);

let focus: Point | undefined;
let drag: { from: Point; isBackground: boolean; moved: boolean; pan: Point } | undefined;
let wasDragged = false;
let wasBackground = false;

const view = computed(() => ({ height: room.height.value, width: room.width.value }));
const pad = computed(() => PictureView.padOf(isSvg));
const centre = computed(() => PictureView.centreOf(view.value));
const scale = computed(() => PictureView.fitOf({ isSvg, natural: natural.value, window: view.value }) * zoom.value);
const shown = computed(() => ({
  height: natural.value.height * scale.value + pad.value * 2,
  width: natural.value.width * scale.value + pad.value * 2,
}));
const offset = computed(() => PictureView.clamp({ pan: pan.value, shown: shown.value, window: view.value }));
const style = computed(() => ({
  height: `${shown.value.height}px`,
  left: `${centre.value.x + offset.value.x}px`,
  padding: `${pad.value}px`,
  top: `${centre.value.y + offset.value.y}px`,
  width: `${shown.value.width}px`,
}));

const onLoad = (event: Event): void => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement)) return;
  natural.value = {
    height: img.naturalHeight || (isSvg ? VECTOR_FALLBACK.height : 0),
    width: img.naturalWidth || (isSvg ? VECTOR_FALLBACK.width : 0),
  };
  isLoaded.value = true;
};

const onDown = (event: PointerEvent): void => {
  if (event.button !== 0) return;
  drag = {
    from: { x: event.clientX, y: event.clientY },
    isBackground: event.target === event.currentTarget,
    moved: false,
    pan: offset.value,
  };
  if (event.currentTarget instanceof HTMLElement) event.currentTarget.setPointerCapture(event.pointerId);
};

const onMove = (event: PointerEvent): void => {
  if (!drag) return;
  const dx = event.clientX - drag.from.x;
  const dy = event.clientY - drag.from.y;
  if (Math.abs(dx) + Math.abs(dy) > DRAG_SLOP) drag.moved = true;
  if (zoom.value <= 1 || !drag.moved) return;
  isDragging.value = true;
  pan.value = PictureView.clamp({
    pan: { x: drag.pan.x + dx, y: drag.pan.y + dy },
    shown: shown.value,
    window: view.value,
  });
};

const onUp = (): void => {
  wasDragged = drag?.moved ?? false;
  wasBackground = drag?.isBackground ?? false;
  isDragging.value = false;
  drag = undefined;
};

// A captured press lands its click on the canvas whatever was under it, so the press itself says whether it began on the veil.
const onClick = (): void => {
  const isDismissal = wasBackground && !wasDragged;
  wasDragged = false;
  wasBackground = false;
  if (isDismissal) emit("dismiss");
};

const onWheel = (event: WheelEvent): void => {
  event.preventDefault();
  if (event.ctrlKey || event.metaKey) {
    const next = Zoom.pinch(zoom.value, event.deltaY);
    if (next === zoom.value) return;
    focus = { x: event.clientX - centre.value.x, y: event.clientY - centre.value.y };
    zoom.value = next;
    return;
  }
  if (zoom.value <= 1) return;
  pan.value = PictureView.clamp({
    pan: { x: offset.value.x - event.deltaX, y: offset.value.y - event.deltaY },
    shown: shown.value,
    window: view.value,
  });
};

watch(zoom, (now, was) => {
  const at = focus ?? { x: 0, y: 0 };
  focus = undefined;
  pan.value = PictureView.clamp({
    pan: PictureView.zoomAbout({ at, pan: offset.value, ratio: now / was }),
    shown: shown.value,
    window: view.value,
  });
});
</script>

<template>
  <div
    class="canvas"
    data-region="preview-canvas"
    :data-dragging="isDragging"
    :data-zoomed="zoom > 1"
    @click="onClick"
    @pointercancel="onUp"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @wheel="onWheel"
  >
    <div
      v-show="!isBroken"
      class="picture item"
      data-region="preview-picture"
      data-theme="light"
      :data-loaded="isLoaded"
      :data-svg="isSvg"
      :data-zoomed="zoom > 1"
      :style="style"
    >
      <img class="image" :alt="title" draggable="false" :src="src" @error="isBroken = true" @load="onLoad" />
    </div>
    <p v-if="isBroken" class="broken">This file can't be drawn here.</p>
  </div>
</template>

<style scoped>
.canvas {
  @apply absolute inset-0 touch-none select-none;
}

.canvas[data-zoomed="true"] {
  @apply cursor-grab;
}

.canvas[data-dragging="true"] {
  @apply cursor-grabbing;
}

.picture {
  @apply absolute -translate-1/2 overflow-hidden rounded-lg opacity-0 shadow-float;
  transition:
    opacity var(--duration-base) var(--ease-out),
    border-radius var(--duration-quick) var(--ease-out),
    box-shadow var(--duration-quick) var(--ease-out);
}

.picture[data-loaded="true"] {
  @apply opacity-100;
}

.picture[data-svg="true"] {
  @apply rounded-xl bg-canvas;
}

.picture[data-zoomed="true"] {
  @apply rounded-none shadow-none;
}

.image {
  @apply pointer-events-none block size-full;
}

.broken {
  @apply absolute top-1/2 left-1/2 m-0 -translate-1/2 rounded-lg bg-surface px-4 py-2.5 ink-text-caption shadow-float;
}

@media (prefers-reduced-motion: reduce) {
  .picture {
    transition: opacity var(--duration-base) var(--ease-out);
  }
}
</style>
