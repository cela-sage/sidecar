<script lang="ts" setup>
const {
  isCompacting = false,
  isOver = false,
  label,
  percent,
} = defineProps<{
  isCompacting?: boolean;
  isOver?: boolean;
  label: string;
  percent: number;
}>();

const CIRCUMFERENCE = 2 * Math.PI * 6;

const dash = computed(() => `${((Math.min(percent, 100) / 100) * CIRCUMFERENCE).toFixed(1)} ${CIRCUMFERENCE}`);
</script>

<template>
  <span class="reading" :data-over="isOver">
    <svg v-if="isCompacting" class="spin spinner" viewBox="0 0 12 12" aria-hidden="true">
      <circle class="track" cx="6" cy="6" r="4.5" />
      <path class="arc" d="M6 1.5a4.5 4.5 0 0 1 4.5 4.5" />
    </svg>
    <svg v-else class="dial" viewBox="0 0 16 16" aria-hidden="true">
      <circle class="track" cx="8" cy="8" r="6" />
      <circle class="arc" cx="8" cy="8" r="6" :stroke-dasharray="dash" />
    </svg>
    <span :class="{ shimmer: isCompacting }">{{ isCompacting ? "Compacting" : label }}</span>
  </span>
</template>

<style scoped>
.reading {
  @apply inline-flex items-center gap-1.5;
}

svg {
  @apply flex-none fill-none;
}

.dial {
  @apply size-3.5 -rotate-90;
}

.spin {
  @apply size-3;
}

.track {
  @apply stroke-border-strong;
  stroke-width: 2.2;
}

.arc {
  @apply stroke-fg;
  stroke-width: 2.2;
  stroke-linecap: round;
}

.reading[data-over="true"] .arc {
  @apply stroke-warning;
}

.spin .track,
.spin .arc {
  stroke-width: 1.75;
}
</style>
