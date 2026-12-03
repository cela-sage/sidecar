<script lang="ts" setup>
import { useEventListener } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

defineOptions({ inheritAttrs: false });
const { label = "Context menu", width = "w-56" } = defineProps<{ label?: string; width?: string }>();

const GAP = 8;

const panel = useTemplateRef<HTMLElement>("panel");
const isShown = ref(false);
const pos = ref({ left: 0, top: 0 });
let point = { x: 0, y: 0 };

const rows = (): HTMLElement[] => [
  ...(panel.value?.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]") ?? []),
];

const place = (): void => {
  const width = panel.value?.offsetWidth ?? 224;
  const height = panel.value?.offsetHeight ?? 200;
  const isOverX = point.x + width + GAP > window.innerWidth;
  const isOverY = point.y + height + GAP > window.innerHeight;
  pos.value = {
    left: isOverX ? Math.max(GAP, point.x - width) : point.x,
    top: isOverY ? Math.max(GAP, point.y - height) : point.y,
  };
};

const openAt = async (x: number, y: number): Promise<void> => {
  point = { x, y };
  if (isShown.value) return place();
  isShown.value = true;
  await nextTick();
  place();
  for (const row of rows()) row.tabIndex = -1;
  panel.value?.focus();
};

const close = (): void => {
  isShown.value = false;
};

const step = (by: number): void => {
  const list = rows();
  const at = list.findIndex((row) => row === document.activeElement);
  const from = at < 0 && by < 0 ? 0 : at;
  list[(from + by + list.length) % list.length]?.focus();
};

useShortcuts(
  { ArrowDown: () => step(1), ArrowUp: () => step(-1), Tab: close },
  { dismiss: close, layer: Layer.Overlay, when: isShown },
);
useEventListener(
  document,
  "pointerdown",
  (event: PointerEvent) => {
    if (isShown.value && event.target instanceof Node && !panel.value?.contains(event.target)) close();
  },
  { capture: true },
);
useEventListener(window, "blur", close);
useEventListener(window, "resize", close);
useEventListener(window, "scroll", close, { capture: true });

defineExpose({ close, openAt });
</script>

<template>
  <Teleport to="body">
    <div
      v-if="isShown"
      v-bind="$attrs"
      ref="panel"
      :aria-label="label"
      class="ink-menu__list menu"
      :class="width"
      role="menu"
      :style="{ left: `${pos.left}px`, top: `${pos.top}px` }"
      tabindex="-1"
      @contextmenu.prevent
    >
      <slot :close="close" />
    </div>
  </Teleport>
</template>

<style scoped>
.menu {
  @apply fixed z-50 outline-none;
  --ink-fill: var(--surface);
}
</style>
