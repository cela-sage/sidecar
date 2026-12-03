<script lang="ts">
import type { Component } from "vue";
import type { AgentFace } from "~~/shared/types/session";

export interface StripeTool {
  key: string;
  name: string;
  tip: string;
  icon: Component;
  isOn: boolean;
  isOff?: boolean;
  live?: "run" | "agent";
  face?: AgentFace;
  badge?: number;
  go: () => void;
}
</script>

<script lang="ts" setup>
const { label, low = [], tools } = defineProps<{ label: string; low?: StripeTool[]; tools: StripeTool[] }>();

const groups = computed(() => [
  { key: "top", tools },
  { key: "low", tools: low },
]);
</script>

<template>
  <nav class="stripe" :aria-label="label">
    <div v-for="group in groups" :key="group.key" class="group" :data-group="group.key">
      <button
        v-for="tool in group.tools"
        :key="tool.key"
        class="tool plain-button focusable"
        type="button"
        :aria-label="tool.name"
        :aria-pressed="tool.isOn"
        :data-tip="tool.tip"
        :disabled="tool.isOff"
        @click="tool.go()"
      >
        <UiIcon :icon="tool.icon" size="sm" />
        <span v-if="tool.badge" class="count ink-text-meta">{{ tool.badge }}</span>
        <span v-if="tool.live" class="live" aria-hidden="true" :data-live="tool.live" />
        <OrgAgentIcon v-if="tool.face" class="face" :icon="tool.face.icon" :name="tool.face.name" :size="12" />
      </button>
    </div>
  </nav>
</template>

<style scoped>
.stripe {
  @apply flex min-h-0 flex-col items-center justify-between pb-1;
}

.group {
  @apply flex flex-col items-center gap-1;
}

.tool {
  @apply relative grid size-8 flex-none place-items-center rounded-lg border-0 bg-transparent text-ink-secondary transition-colors duration-instant ease-out hover:bg-surface-raised hover:text-ink;
}

.tool[aria-pressed="true"] {
  @apply bg-surface text-ink;
}

.tool:disabled {
  @apply text-ink-tertiary hover:bg-transparent hover:text-ink-tertiary;
}

.count {
  @apply absolute -top-0.5 -right-0.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-surface-raised px-1 text-ink-secondary;
}

.live {
  @apply absolute top-1 right-1 size-1.5 rounded-full bg-success;
}

.live[data-live="agent"] {
  @apply bg-tint-violet;
}

.face {
  @apply absolute -right-0.5 -bottom-0.5;
}

@media (prefers-reduced-motion: reduce) {
  .tool {
    @apply transition-none;
  }
}
</style>
