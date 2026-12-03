<script lang="ts" setup>
import { useEventListener, useRafFn } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

type Placement = "bottom" | "left" | "right" | "top";

interface Point {
  left: number;
  top: number;
}

const {
  align = "center",
  estimatedHeight = 220,
  offset = 8,
  placement: preferred = "right",
  width = "w-64",
} = defineProps<{
  align?: "center" | "end";
  estimatedHeight?: number;
  offset?: number;
  placement?: Placement;
  width?: string;
}>();

const CARD_W = 240;
const trigger = useTemplateRef<HTMLElement>("trigger");
const panel = useTemplateRef<HTMLElement>("panel");
const isOpen = ref(false);
const side = ref<Placement>(preferred);
const pos = ref<Point>({ left: 0, top: 0 });

const fits = (at: Placement, box: DOMRect): boolean => {
  const { innerHeight: vh, innerWidth: vw } = window;
  const centerX = box.left + box.width / 2;
  const centerY = box.top + box.height / 2;
  const acrossX =
    align === "end"
      ? box.right - CARD_W >= offset && box.right <= vw - offset
      : centerX - CARD_W / 2 >= offset && centerX + CARD_W / 2 <= vw - offset;
  const acrossY = centerY - estimatedHeight / 2 >= offset && centerY + estimatedHeight / 2 <= vh - offset;
  const room: Record<Placement, boolean> = {
    bottom: vh - box.bottom >= estimatedHeight + offset && acrossX,
    left: box.left >= CARD_W + offset && acrossY,
    right: vw - box.right >= CARD_W + offset && acrossY,
    top: box.top >= estimatedHeight + offset && acrossX,
  };
  return room[at];
};

const anchorOf = (at: Placement, box: DOMRect): Point => {
  const across = align === "end" ? box.right : box.left + box.width / 2;
  const anchors: Record<Placement, Point> = {
    bottom: { left: across, top: box.bottom + offset },
    left: { left: box.left - offset, top: box.top + box.height / 2 },
    right: { left: box.right + offset, top: box.top + box.height / 2 },
    top: { left: across, top: box.top - offset },
  };
  return anchors[at];
};

interface Span {
  half: number;
  limit: number;
  value: number;
}

const clamp = ({ half, limit, value }: Span): number =>
  limit - offset - half >= offset + half ? Math.min(Math.max(value, offset + half), limit - offset - half) : value;

const place = (): void => {
  if (!trigger.value) return;
  const box = trigger.value.getBoundingClientRect();
  const order: Placement[] = [
    preferred,
    ...(["right", "top", "bottom", "left"] as const).filter((at) => at !== preferred),
  ];
  side.value = order.find((at) => fits(at, box)) ?? preferred;
  const { left, top } = anchorOf(side.value, box);
  const height = panel.value?.offsetHeight ?? estimatedHeight;
  const cardWidth = panel.value?.offsetWidth ?? CARD_W;
  const isSideways = side.value === "left" || side.value === "right";
  const across =
    align === "end"
      ? Math.min(Math.max(left, offset + cardWidth), window.innerWidth - offset)
      : clamp({ half: cardWidth / 2, limit: window.innerWidth, value: left });
  pos.value = isSideways
    ? { left, top: clamp({ half: height / 2, limit: window.innerHeight, value: top }) }
    : { left: across, top };
};

let lastBox = "";
const tracking = useRafFn(
  () => {
    const box = trigger.value?.getBoundingClientRect();
    const key = box ? [box.left, box.top, box.width, box.height].join("|") : "";
    if (key === lastBox) return;
    lastBox = key;
    place();
  },
  { immediate: false },
);

const show = async (): Promise<void> => {
  isOpen.value = true;
  await nextTick();
  place();
  tracking.resume();
};

const close = (): void => {
  if (!isOpen.value) return;
  isOpen.value = false;
  tracking.pause();
};

const toggle = (): void => {
  if (isOpen.value) return close();
  void show();
};

useShortcuts({}, { dismiss: close, layer: Layer.Overlay, when: isOpen });
useEventListener(
  document,
  "click",
  (event: MouseEvent) => {
    const { target } = event;
    if (!isOpen.value || !(target instanceof Node)) return;
    if (trigger.value?.contains(target) || panel.value?.contains(target)) return;
    close();
  },
  { capture: true },
);
useEventListener(window, "scroll", () => isOpen.value && place(), { capture: true });
useEventListener(window, "resize", () => isOpen.value && place());

defineExpose({ close, open: show, toggle });
</script>

<template>
  <div ref="trigger" class="inline-flex" @click.stop="toggle">
    <slot :open="isOpen" name="trigger" />
  </div>

  <Teleport to="body">
    <Transition name="popover">
      <div
        v-if="isOpen"
        ref="panel"
        class="anchor"
        :data-align="align"
        :data-placement="side"
        :style="{ left: `${pos.left}px`, top: `${pos.top}px` }"
      >
        <div :class="width" class="card">
          <slot :close="close" />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.anchor {
  @apply fixed z-50;
}

.card {
  @apply rounded-md border border-line bg-surface-raised shadow-float;
  --ink-fill: var(--surface);
}

[data-placement="bottom"] {
  @apply -translate-x-1/2;
}

[data-placement="left"] {
  @apply -translate-x-full -translate-y-1/2;
}

[data-placement="right"] {
  @apply -translate-y-1/2;
}

[data-placement="top"] {
  @apply -translate-x-1/2 -translate-y-full;
}

[data-align="end"][data-placement="bottom"] {
  @apply -translate-x-full;
}

[data-align="end"][data-placement="top"] {
  @apply -translate-x-full -translate-y-full;
}

.popover-enter-active,
.popover-leave-active {
  @apply transition-opacity duration-quick ease-out motion-reduce:transition-none;
}

.popover-enter-from,
.popover-leave-to {
  @apply opacity-0;
}
</style>
