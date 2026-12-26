<script lang="ts" setup>
import { useScrollEdge } from "@cela/design";
import { useResizeObserver } from "@vueuse/core";
import type { DockTab } from "~~/shared/types/dock";

type Side = "after" | "before";

const { label, tabs } = defineProps<{ label: string; tabs: DockTab[] }>();
const emit = defineEmits<{ told: [work: Promise<string | undefined>] }>();

const dock = $dock();
const dragging = ref<DockTab>();
const hover = ref<{ id: string; side: Side }>();
const cut = ref(new Set<string>());
const row = useTemplateRef<HTMLElement>("row");
const { end, start } = useScrollEdge(row, "x");
const shown = computed(() => tabs.find((one) => dock.isShowing(one))?.id);
const hidden = computed(() => tabs.filter((one) => cut.value.has(one.id)));

const onCut = ({ id }: DockTab, isCut: boolean): void => {
  if (isCut) cut.value.add(id);
  else cut.value.delete(id);
};

const carry = (event: DragEvent, tab: DockTab): void => {
  event.dataTransfer?.setData("application/x-sidecar-dock-tab", tab.id);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
  requestAnimationFrame(() => (dragging.value = tab));
};

const letGo = (): void => {
  dragging.value = undefined;
  hover.value = undefined;
};

const over = (event: DragEvent, { id }: DockTab): void => {
  const el = event.currentTarget;
  if (!dragging.value || !(el instanceof HTMLElement)) return;
  event.preventDefault();
  const { left, width } = el.getBoundingClientRect();
  const side: Side = event.clientX < left + width / 2 ? "before" : "after";
  hover.value = id === dragging.value.id ? undefined : { id, side };
};

const drop = (event: DragEvent, { id }: DockTab): void => {
  const moved = dragging.value;
  const side = hover.value?.side;
  letGo();
  if (!moved || !side) return;
  event.preventDefault();
  const others = tabs.filter((one) => one.id !== moved.id);
  dock.move(moved, others.findIndex((one) => one.id === id) + (side === "after" ? 1 : 0));
};

const reach = (): void => {
  row.value?.querySelector('[data-selected="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
};

watch(shown, reach, { flush: "post" });
useResizeObserver(row, reach);
</script>

<template>
  <div class="ink-scroll-edge-x side" :data-edge-end="end" :data-edge-start="start">
    <div ref="row" class="row" role="tablist" :aria-label="label">
      <DockTabItem
        v-for="tab in tabs"
        :key="tab.id"
        :data-dragging="dragging?.id === tab.id"
        :data-drop="hover?.id === tab.id ? hover.side : undefined"
        :tab="tab"
        @cut="onCut(tab, $event)"
        @dragend="letGo"
        @dragleave="hover = undefined"
        @dragover="over($event, tab)"
        @dragstart="carry($event, tab)"
        @drop="drop($event, tab)"
        @told="emit('told', $event)"
      />
    </div>
  </div>
  <DockTabMore v-if="hidden.length" :tabs="hidden" />
</template>

<style scoped>
.side {
  @apply min-w-0;
}

.row {
  @apply flex scrollbar-none items-center gap-1 overflow-x-auto;
}
</style>
