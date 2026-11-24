<script lang="ts" setup>
type Axis = "x" | "y";

const size = defineModel<number>({ required: true });
const isPast = defineModel<boolean>("past", { default: false });
const {
  axis = "x",
  edge = "start",
  folds = false,
  initial,
  label,
  max = 640,
  min = 200,
} = defineProps<{
  axis?: Axis;
  edge?: "start" | "end";
  folds?: boolean;
  initial: number;
  label: string;
  max?: number;
  min?: number;
}>();

const STEP = 16;
const KEYS: Record<Axis, [string, string]> = { x: ["ArrowLeft", "ArrowRight"], y: ["ArrowUp", "ArrowDown"] };
const sign = edge === "end" ? -1 : 1;

const handle = useTemplateRef<HTMLElement>("handle");
const isDragging = ref(false);
let start = 0;
let startSize = 0;

const at = (event: PointerEvent): number => (axis === "x" ? event.clientX : event.clientY);

// The positioned box both panes share, since a handle can sit in a wrapper as small as its own pane, as the tool window's does.
const ceiling = (): number => {
  const shared = handle.value?.offsetParent;
  const room = (axis === "x" ? shared?.clientWidth : shared?.clientHeight) ?? Number.POSITIVE_INFINITY;
  return Math.min(max, room - Pane.mainMin[axis]);
};

const bound = (next: number): number => Math.round(Math.max(min, Math.min(next, ceiling())));

// A frame or an editor under the pointer would swallow the drag, so they go inert until it ends.
const onDown = (event: PointerEvent): void => {
  if (event.button !== 0) return;
  event.preventDefault();
  start = at(event);
  startSize = size.value;
  isDragging.value = true;
  handle.value?.setPointerCapture(event.pointerId);
  document.documentElement.dataset.paneDragging = axis;
};

const onMove = (event: PointerEvent): void => {
  if (!isDragging.value) return;
  const next = startSize + sign * (at(event) - start);
  if (folds) isPast.value = next > ceiling();
  size.value = bound(next);
};

const onReset = (): void => {
  isPast.value = false;
  size.value = bound(initial);
};

const onUp = (): void => {
  isDragging.value = false;
  delete document.documentElement.dataset.paneDragging;
};

const onKey = (event: KeyboardEvent): void => {
  const [less, more] = KEYS[axis];
  const next: Record<string, number> = {
    [less]: size.value - sign * STEP,
    [more]: size.value + sign * STEP,
    End: max,
    Home: min,
  };
  if (!(event.key in next)) return;
  event.preventDefault();
  size.value = bound(next[event.key] ?? size.value);
};

onScopeDispose(onUp);
</script>

<template>
  <div
    ref="handle"
    class="resizer focusable"
    role="separator"
    tabindex="0"
    :aria-orientation="axis === 'x' ? 'vertical' : 'horizontal'"
    :aria-label="label"
    :aria-valuemax="max"
    :aria-valuemin="min"
    :aria-valuenow="size"
    :data-axis="axis"
    :data-dragging="isDragging"
    data-tip="Drag to resize, double-click to reset"
    @dblclick="onReset"
    @keydown="onKey"
    @lostpointercapture="onUp"
    @pointercancel="onUp"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
  />
</template>

<style scoped>
/* Sits in a zero-size track, so the hit area reaches into the gap on both sides. */
.resizer {
  @apply relative z-2 touch-none;
}

.resizer[data-axis="x"] {
  @apply -mx-1.5 h-full w-3 cursor-col-resize;
}

.resizer[data-axis="y"] {
  @apply -my-1.5 h-3 w-full cursor-row-resize;
}

/* ::before, because data-tip's ::after carries the tip's padding, which would widen the line to the tip's size. */
.resizer::before {
  @apply absolute rounded-full bg-primary opacity-0 transition-opacity duration-(--duration-base) ease-out content-[''];
}

.resizer[data-axis="x"]::before {
  @apply inset-x-1.25 inset-y-3;
}

.resizer[data-axis="y"]::before {
  @apply inset-x-3 inset-y-1.25;
}

.resizer:hover::before,
.resizer:focus-visible::before,
.resizer[data-dragging="true"]::before {
  @apply opacity-100;
}

@media (prefers-reduced-motion: reduce) {
  .resizer::before {
    @apply transition-none;
  }
}
</style>

<style>
:root[data-pane-dragging] {
  @apply select-none;
}

:root[data-pane-dragging="x"] {
  @apply cursor-col-resize;
}

:root[data-pane-dragging="y"] {
  @apply cursor-row-resize;
}

:root[data-pane-dragging] iframe,
:root[data-pane-dragging] .monaco-editor,
:root[data-pane-dragging] .xterm {
  @apply pointer-events-none;
}
</style>
