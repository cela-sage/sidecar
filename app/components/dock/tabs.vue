<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { DockTab } from "~~/shared/types/dock";

type Side = "after" | "before";

const { tabs } = defineProps<{ tabs: DockTab[] }>();
const emit = defineEmits<{ told: [work: Promise<string | undefined>] }>();

const dock = $dock();
const dragging = ref<DockTab>();
const hover = ref<{ id: string; side: Side }>();
const row = useTemplateRef<HTMLElement[]>("row");
const shown = computed(() => tabs.find((one) => dock.isShowing(one))?.id);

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
  const tab = row.value?.find((one) => one.dataset.selected === "true");
  tab?.scrollIntoView({ block: "nearest", inline: "nearest" });
};

watch(shown, reach, { flush: "post" });
</script>

<template>
  <div
    v-for="tab in tabs"
    :key="tab.id"
    ref="row"
    class="tab"
    role="presentation"
    :data-agent="!!tab.task"
    :data-dragging="dragging?.id === tab.id"
    :data-drop="hover?.id === tab.id ? hover.side : undefined"
    :data-selected="dock.isShowing(tab)"
    @dragleave="hover = undefined"
    @dragover="over($event, tab)"
    @drop="drop($event, tab)"
  >
    <button
      class="label focusable"
      draggable="true"
      role="tab"
      type="button"
      aria-controls="dock"
      :aria-selected="dock.isShowing(tab)"
      :data-kind="tab.kind"
      @click="dock.press(tab)"
      @dragend="letGo"
      @dragstart="carry($event, tab)"
    >
      <template v-if="tab.kind === 'shell'">
        <Icon name="terminal" :size="14" />
        <span class="title">{{ tab.title }}</span>
      </template>
      <DockAgentTab v-else-if="tab.task" :tab="tab" />
      <template v-else-if="tab.kind === 'run'">
        <RunStatusMark :status="tab.status" />
        <span class="title">{{ tab.title }}</span>
      </template>
      <DockSessionTab v-else :tab="tab" />
    </button>
    <DockTabEnd class="end" :tab="tab" @told="emit('told', $event)" />
  </div>
</template>

<style scoped>
.tab {
  @apply relative inline-flex h-7 flex-none items-center rounded-lg ink-text-meta text-ink-secondary transition-colors duration-instant ease-out;
}

.tab:hover {
  @apply bg-ink/5 text-ink;
}

.tab[data-selected="true"] {
  @apply bg-ink/10 text-ink;
}

.tab[data-agent="true"] {
  @apply transition-[opacity,translate,color,background-color] duration-(--duration-settle) ease-out starting:-translate-x-1 starting:opacity-0;
}

.tab[data-dragging="true"] {
  @apply opacity-40;
}

.tab[data-drop="before"]::before,
.tab[data-drop="after"]::after {
  content: "";
  @apply absolute inset-y-1 w-0.5 rounded-full bg-invert;
}

.tab[data-drop="before"]::before {
  @apply left-0;
}

.tab[data-drop="after"]::after {
  @apply right-0;
}

.label {
  @apply inline-flex h-full cursor-pointer items-center gap-1.5 rounded-lg bg-transparent pr-1 pl-2.5;
}

.title {
  @apply max-w-40 truncate;
}

/* It keeps its room while it hides, so no tab moves under the pointer. */
.end {
  @apply opacity-0;
}

.tab:is(:hover, :focus-within, [data-selected="true"]) .end {
  @apply opacity-100;
}

@media (prefers-reduced-motion: reduce) {
  .tab {
    @apply transition-none;
  }

  .tab[data-agent="true"] {
    @apply transition-opacity starting:translate-x-0;
  }
}
</style>
