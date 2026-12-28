<script lang="ts" setup>
import { Figures, type ChartOf } from "~~/shared/utils/figure";

const { as, main, text, title } = defineProps<{ as?: ChartOf["as"]; main?: string; text: string; title: string }>();

const chart = computed(() => Figures.chart({ text, ...filled({ as, main }) }));
const label = computed(() =>
  [title, ...(chart.value?.rows ?? []).map((row) => `${row.label}: ${row.words}`)].join(". "),
);
</script>

<template>
  <div v-if="chart" class="part">
    <MarkdownFigureLine v-if="chart.look === 'line'" :chart="chart" :label="label" :title="title" />
    <template v-else>
      <span class="title">{{ title }}</span>
      <MarkdownFigureBars :chart="chart" :label="label" />
    </template>
  </div>
</template>

<style scoped>
.part {
  @apply flex w-102 max-w-full flex-col gap-3 pt-0.5;
}

.title {
  @apply ink-text-body-strong;
}
</style>
