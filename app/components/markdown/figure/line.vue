<script lang="ts" setup>
import { LineChart } from "@cela/design";
import { clamp } from "es-toolkit";
import type { ChartRead } from "~~/shared/utils/figure";

const { chart, label, title } = defineProps<{ chart: ChartRead; label: string; title: string }>();

const pointed = ref<number>();

const points = computed(() =>
  chart.rows.map(({ value }, at) => ({ x: at / (chart.rows.length - 1), y: value / chart.top })),
);
const main = computed(() => (chart.main ? chart.rows.indexOf(chart.main) : undefined));
const at = computed(() => pointed.value ?? main.value ?? chart.rows.length - 1);
const read = computed(() => chart.rows[at.value]);
const place = computed(() => {
  const { x = 0, y = 0 } = points.value[at.value] ?? {};
  return { "--x": `${x * 100}%`, "--y": `${y * 100}%` };
});

const point = ({ clientX, currentTarget }: PointerEvent): void => {
  if (!(currentTarget instanceof Element)) return;
  const { left, width } = currentTarget.getBoundingClientRect();
  pointed.value = Math.round(clamp((clientX - left) / width, 0, 1) * (chart.rows.length - 1));
};
</script>

<template>
  <span class="head">
    <span class="title">{{ title }}</span>
    <span v-if="read" class="read">{{ read.label }}: {{ read.words }}</span>
  </span>
  <div class="plot" :style="place" @pointerleave="pointed = undefined" @pointermove="point">
    <LineChart class="line" :label="label" :points="points" />
    <span class="mark" :data-pointed="pointed !== undefined" />
  </div>
  <span class="ends" aria-hidden="true">
    <span>{{ chart.rows[0]?.label }}</span>
    <span>{{ chart.rows.at(-1)?.label }}</span>
  </span>
</template>

<style scoped>
.head {
  @apply flex items-baseline justify-between gap-4;
}

.title {
  @apply ink-text-body-strong;
}

.read {
  @apply ink-text-small whitespace-nowrap text-ink-secondary tabular-nums;
}

.plot {
  @apply relative mx-1 border-b border-ink/14 pt-1;
  color: var(--ink-who, var(--ink));
}

.plot .line {
  @apply h-30;
}

.mark {
  @apply pointer-events-none absolute bottom-0 h-30;
  left: var(--x);
}

.mark::after {
  @apply absolute size-2 -translate-x-1/2 translate-y-1/2 rounded-full bg-current ring-2 ring-surface content-[""];
  bottom: var(--y);
}

.mark[data-pointed="true"]::before {
  @apply absolute inset-y-0 w-px bg-ink/26 content-[""];
}

.ends {
  @apply flex justify-between ink-text-caption text-ink-secondary;
}
</style>
