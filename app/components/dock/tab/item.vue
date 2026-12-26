<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import { useIntersectionObserver } from "@vueuse/core";
import type { DockTab } from "~~/shared/types/dock";

const WHOLE = 0.98;

const { tab } = defineProps<{ tab: DockTab }>();
const emit = defineEmits<{ cut: [isCut: boolean]; told: [work: Promise<string | undefined>] }>();

const dock = $dock();
const root = useTemplateRef<HTMLElement>("root");
const isShown = computed(() => dock.shown?.id === tab.id);
const shell = computed(() => (tab.task ? $agentShells().shellOf(tab) : undefined));

useIntersectionObserver(
  root,
  (entries) => {
    const last = entries.at(-1);
    if (last) emit("cut", last.intersectionRatio < WHOLE);
  },
  { threshold: [0, WHOLE] },
);
</script>

<template>
  <div ref="root" class="tab" role="presentation" :data-agent="!!tab.task" :data-selected="isShown">
    <button
      class="label focusable"
      draggable="true"
      role="tab"
      type="button"
      aria-controls="dock"
      :aria-selected="isShown"
      @click="dock.open(tab)"
    >
      <DockTabMark :tab="tab" />
      <Tooltip v-if="shell" :label="`${shell.agent}'s shell, ${shell.task.command}`">
        <span class="title">{{ dock.labelOf(tab) }}</span>
      </Tooltip>
      <span v-else class="title">{{ dock.labelOf(tab) }}</span>
    </button>
    <DockTabEnd class="end" :tab="tab" @told="emit('told', $event)" />
  </div>
</template>

<style scoped>
.tab {
  @apply relative inline-flex h-7 w-40 min-w-28 items-center rounded-lg bg-ink/6 ink-text-meta text-ink-secondary transition-colors duration-instant ease-out;
}

.tab:hover {
  @apply bg-ink/9 text-ink;
}

.tab[data-selected="true"] {
  @apply bg-ink/14 text-ink;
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
  @apply inline-flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-lg bg-transparent pr-1 pl-2.5;
}

.title {
  @apply truncate;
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
