<script lang="ts" setup>
import { Check } from "@lucide/vue";
import type { TicketStep } from "~/utils/ticket/board";

const { steps } = defineProps<{ steps: TicketStep[] }>();

const says = computed(() => steps.map((step) => `${step.label}, ${step.says}`).join(", "));
</script>

<template>
  <span class="pills" role="img" :aria-label="says">
    <span v-for="step in steps" :key="step.key" class="pill typo-mono-micro" :data-state="step.state">
      <UiIcon v-if="step.state === 'done'" class="tick" :icon="Check" size="xs" />{{ step.label }}
    </span>
  </span>
</template>

<style scoped>
.pills {
  @apply inline-flex flex-none items-center gap-1;
}

.pill {
  @apply inline-flex h-4.5 flex-none items-center gap-1 rounded-full border border-border-strong px-1.5 whitespace-nowrap text-muted;
}

.pill[data-state="now"] {
  @apply border-secondary bg-secondary text-secondary-content;
}

.pill[data-state="done"] {
  @apply border-transparent bg-success-soft text-success;
}

.tick {
  @apply size-2.5;
}
</style>
