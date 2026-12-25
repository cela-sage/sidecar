<script lang="ts" setup>
import { Icon, IconButton, Tooltip } from "@cela/design";
import type { DockTab } from "~~/shared/types/dock";

type Side = "after" | "before";

const { shown, tabs } = defineProps<{ shown?: DockTab; tabs: DockTab[] }>();
const emit = defineEmits<{ close: [tab: DockTab] }>();

const dock = $dock();
const dragging = ref<DockTab>();
const hover = ref<{ id: string; side: Side }>();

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
</script>

<template>
  <div
    v-for="tab in tabs"
    :key="tab.id"
    class="tab"
    role="presentation"
    :data-agent="!!tab.task"
    :data-dragging="dragging?.id === tab.id"
    :data-drop="hover?.id === tab.id ? hover.side : undefined"
    :data-selected="tab.id === shown?.id"
    @dragleave="hover = undefined"
    @dragover="over($event, tab)"
    @drop="drop($event, tab)"
  >
    <button
      class="label focusable"
      draggable="true"
      role="tab"
      type="button"
      :aria-selected="tab.id === shown?.id"
      :data-kind="tab.kind"
      @click="dock.pick(tab)"
      @dragend="letGo"
      @dragstart="carry($event, tab)"
    >
      <template v-if="tab.kind === 'shell'">
        <Icon name="terminal" :size="12" />
        {{ tab.title }}
      </template>
      <DockAgentTab v-else-if="tab.task" :tab="tab" />
      <template v-else-if="tab.kind === 'run'">
        <RunStatusMark :status="tab.status" />
        {{ tab.title }}
      </template>
      <template v-else>
        <span v-if="dock.sessionOf(tab)?.role" class="role">{{ dock.sessionOf(tab)?.role }}</span>
        {{ dock.sessionOf(tab)?.name ?? tab.key }}
      </template>
    </button>
    <Tooltip :label="`Close ${dock.labelOf(tab)}`">
      <IconButton
        class="close"
        :data-empty="!!tab.task && tab.status === 'running'"
        icon="x"
        :label="`Close ${dock.labelOf(tab)}`"
        size="sm"
        @click="emit('close', tab)"
      />
    </Tooltip>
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

.close {
  @apply opacity-0;
}

.close[data-empty="true"] {
  @apply invisible;
}

.tab:hover .close,
.tab:focus-within .close,
.tab[data-selected="true"] .close {
  @apply opacity-100;
}

.role {
  @apply rounded-sm bg-canvas px-1.25 py-px ink-text-meta font-medium tracking-wide text-ink-secondary;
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
