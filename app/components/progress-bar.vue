<script lang="ts" setup>
const {
  isWaiting = false,
  label,
  share,
} = defineProps<{
  /** Whether nothing can be counted now, so it breathes instead of growing. */
  isWaiting?: boolean;
  label: string;
  /** From 0 to 1. */
  share: number;
}>();
const percent = computed(() => Math.round(Math.min(share, 1) * 100));
</script>

<template>
  <span
    :aria-label="label"
    :aria-valuenow="isWaiting ? undefined : percent"
    aria-valuemax="100"
    aria-valuemin="0"
    class="track"
    :data-waiting="isWaiting"
    role="progressbar"
  >
    <span class="fill" :style="{ width: `${percent}%` }" />
  </span>
</template>

<style scoped>
.track {
  @apply block h-1.5 overflow-hidden rounded-full bg-ink/12;
}

.track[data-waiting="true"] {
  @apply ink-breathe;
}

.fill {
  @apply block h-full rounded-full bg-[var(--heat,var(--ink))] transition-[width,background-color] duration-slow ease-out motion-reduce:transition-none;
}
</style>
