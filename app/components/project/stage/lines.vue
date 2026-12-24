<script lang="ts" setup>
import type { ChartPlaces } from "~/utils/project";

const { places } = defineProps<{ places: ChartPlaces }>();

const flow = $projectFlow();
const GAP = 10;

const trunk = computed(() => {
  const { at, size } = places.chief;
  return at[1] + size / 2 + GAP;
});
const span = computed(() => {
  const [first, last] = [places.drops[0], places.drops.at(-1)];
  return first && last ? last[0] - first[0] : 0;
});
</script>

<template>
  <div
    class="lines"
    aria-hidden="true"
    :data-filming="flow.filming"
    :style="{
      '--bar': `${places.bar}px`,
      '--span': `${span}px`,
      '--trunk': `${trunk}px`,
      '--x': `${places.chief.at[0]}px`,
    }"
  >
    <i class="trunk" />
    <i class="bar" />
  </div>
</template>

<style scoped>
.trunk,
.bar {
  @apply absolute left-(--x) bg-line transition-[top,height,width] duration-travel ease-in-out;
}

.trunk {
  @apply top-(--trunk) h-[calc(var(--bar)-var(--trunk))] w-px;
}

.bar {
  @apply top-(--bar) h-px w-(--span) -translate-x-1/2;
}

.lines {
  animation: come var(--duration-arrive) var(--ease-out) backwards;
}

.lines[data-filming="domains"] .trunk {
  animation: come var(--duration-arrive) var(--ease-out) 700ms backwards;
}

.lines[data-filming="domains"] .bar {
  animation: come var(--duration-arrive) var(--ease-out) 900ms backwards;
}

@keyframes come {
  from {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .trunk,
  .bar {
    @apply transition-none;
  }
}
</style>
