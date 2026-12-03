<script lang="ts" setup>
import { Check } from "@lucide/vue";
import type { TicketStep } from "~/utils/ticket/board";

const { steps } = defineProps<{ steps: TicketStep[] }>();

const says = computed(() => steps.map((step) => `${step.label}, ${step.says}`).join(", "));
</script>

<template>
  <span class="pills" role="img" :aria-label="says">
    <span v-for="step in steps" :key="step.key" class="pill ink-text-meta" :data-state="step.state">
      <UiIcon v-if="step.state === 'done'" class="tick" :icon="Check" size="xs" />{{ step.label }}
    </span>
  </span>
</template>

<style scoped>
.pills {
  @apply inline-flex flex-none items-center gap-1;
}

.pill {
  @apply inline-flex h-4.5 flex-none items-center gap-1 rounded-full border border-line-strong px-1.5 whitespace-nowrap text-ink-secondary;
}

.pill[data-state="now"] {
  @apply border-line-strong bg-ink-secondary text-on-invert;
}

.pill[data-state="done"] {
  @apply border-transparent bg-surface-raised text-success;
}

.tick {
  @apply size-2.5;
}
</style>
