<script lang="ts" setup>
import type { AgentPresence } from "~~/shared/types/session";

const {
  icon,
  isFaded = false,
  isSelected = false,
  isStacked = false,
  name = "Agent",
  presence,
  size = 20,
} = defineProps<{
  icon: number;
  isFaded?: boolean;
  isSelected?: boolean;
  isStacked?: boolean;
  name?: string;
  presence?: AgentPresence;
  size?: number;
}>();

const cells = computed(() => AgentIcons.cellsOf(icon));
const label = computed(() => [name, presence].filter(Boolean).join(", "));
const hasDot = computed(() => presence === "online" || presence === "offline");
</script>

<template>
  <span
    class="agent-icon"
    role="img"
    :aria-label="label"
    :data-faded="isFaded"
    :data-ink="AgentIcons.inkOf(icon)"
    :data-presence="presence"
    :data-selected="isSelected"
    :data-stacked="isStacked"
    :style="{ '--size': `${size}px` }"
  >
    <svg viewBox="0 0 5 5" aria-hidden="true">
      <rect v-for="{ row, col } in cells" :key="`${row}:${col}`" :x="col" :y="row" width="1.04" height="1.04" />
    </svg>
    <span v-if="hasDot" class="dot" aria-hidden="true" />
  </span>
</template>

<style scoped>
.agent-icon {
  @apply relative inline-flex size-(--size) flex-none items-center justify-center align-middle;
  --dot: max(--spacing(1.5), calc(var(--size) * 0.28));
  background-color: color-mix(in oklch, var(--agent-ink) 15%, var(--surface));
  border-radius: max(--spacing(1), 26%);
}

.agent-icon svg {
  @apply size-3/5 fill-agent-ink;
  shape-rendering: crispEdges;
}

.dot {
  @apply absolute -right-0.5 -bottom-0.5 size-(--dot) rounded-full ring-2 ring-surface;
}

.agent-icon[data-presence="online"] .dot {
  @apply bg-success;
}

.agent-icon[data-presence="offline"] .dot {
  @apply border-2 border-line bg-surface;
}

.agent-icon[data-presence="removed"],
.agent-icon[data-faded="true"] {
  @apply opacity-50 grayscale;
}

.agent-icon[data-stacked="true"] {
  @apply ring-2 ring-surface;
}

.agent-icon[data-selected="true"] {
  @apply ring-2 ring-surface outline-2 outline-offset-2 outline-ink;
}
</style>
