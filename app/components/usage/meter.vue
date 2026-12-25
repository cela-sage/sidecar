<script lang="ts" setup>
const { about, label, percent } = defineProps<{ about: string; label: string; percent: number }>();
</script>

<template>
  <span class="meter">
    <span class="words">
      <span class="label">{{ label }}</span>
      <span class="about">{{ about }}</span>
      <span class="percent">{{ percent }}%</span>
    </span>
    <span
      :aria-label="label"
      :aria-valuenow="percent"
      aria-valuemax="100"
      aria-valuemin="0"
      class="track"
      role="progressbar"
    >
      <span class="fill" :style="{ width: `${Math.min(percent, 100)}%` }" />
    </span>
  </span>
</template>

<style scoped>
.meter {
  @apply flex w-full min-w-0 flex-col gap-2;
}

.words {
  @apply flex min-w-0 items-center gap-2.5 ink-text-small;
}

.label {
  @apply flex-none text-ink;
}

.about {
  @apply min-w-0 truncate text-ink-tertiary;
}

.percent {
  @apply ml-auto flex-none text-ink-secondary tabular-nums;
}

.track {
  @apply block h-1.5 overflow-hidden rounded-full bg-line;
}

.fill {
  @apply block h-full rounded-full bg-ink transition-[width] duration-slow ease-out;
}
</style>
