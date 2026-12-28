<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { ChartRead, ChartRow } from "~~/shared/utils/figure";

const { chart, label } = defineProps<{ chart: ChartRead; label: string }>();

const NAMED = 8;

const isNamed = (row: ChartRow): boolean => chart.rows.length <= NAMED || row === chart.main || row.value === chart.top;

const bars = computed(() =>
  chart.rows.map((row) => ({
    ...row,
    isMain: chart.main ? row === chart.main : undefined,
    share: `${(row.value / chart.top) * 100}%`,
    shown: isNamed(row) ? row.words : "",
  })),
);
</script>

<template>
  <div :aria-label="label" class="bars" :data-look="chart.look" role="img">
    <Tooltip
      v-for="bar in bars"
      :key="bar.label"
      class="tip"
      :label="`${bar.label}: ${bar.words}`"
      :open="bar.shown ? false : undefined"
    >
      <span class="row" :data-main="bar.isMain" :style="{ '--share': bar.share }">
        <span class="name">{{ bar.label }}</span>
        <span class="track">
          <span class="bar" />
          <span class="value">{{ bar.shown }}</span>
        </span>
      </span>
    </Tooltip>
  </div>
</template>

<style scoped>
.bars {
  @apply grid ink-text-caption text-ink-secondary tabular-nums;
}

.bars[data-look="columns"] {
  @apply auto-cols-fr grid-flow-col gap-2;
}

.bars[data-look="bars"] {
  @apply gap-1.5;
}

.row {
  @apply flex w-full;
}

.track {
  @apply flex flex-1;
}

.bar {
  @apply block flex-none bg-ink/26;
}

.row[data-main="true"] {
  @apply font-medium text-ink;
}

.row:is([data-main="true"], :not([data-main])) .bar {
  background: var(--ink-who, var(--ink));
}

[data-look="columns"] .row {
  @apply flex-col-reverse items-center gap-1.5;
}

[data-look="columns"] .track {
  @apply h-36 w-full flex-none flex-col-reverse items-center gap-1 border-b border-ink/14 pt-5;
}

[data-look="columns"] .bar {
  @apply min-h-0.5 w-full max-w-6 rounded-t-xs;
  height: var(--share);
  flex-shrink: 1;
}

[data-look="bars"] .row {
  @apply flex-col gap-1;
}

[data-look="bars"] .track {
  @apply items-center gap-2;
}

[data-look="bars"] .bar {
  @apply h-3 min-w-0.5 shrink rounded-r-xs;
  width: var(--share);
}

.value {
  @apply flex-none whitespace-nowrap;
}
</style>
