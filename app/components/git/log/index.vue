<script lang="ts" setup>
import { useInfiniteScroll } from "@vueuse/core";

const { isShort } = defineProps<{ isShort: boolean }>();

const { log, tab } = $git();
const filters = useTemplateRef<{ focus: () => void }>("filters");
const table = useTemplateRef<HTMLElement>("table");

const graph = computed(() => GitGraph.of(log.rows, log.isFiltering));

const scope = computed(() => {
  if (!log.isFiltering) return tab.repo?.logScope ?? "";
  const count = log.rows.length;
  return `${count}${log.hasMore ? "+" : ""} ${count === 1 ? "commit matches" : "commits match"}`;
});

const none = computed(() => {
  const typed = log.text.trim();
  if (typed) return `No commit matches ${typed}`;
  if (log.branch) return `No commit on ${log.branch}`;
  const main = tab.repo?.mainName;
  return `No commit on ${tab.repo?.label ?? "HEAD"}${main ? ` or ${main}` : ""}`;
});

useInfiniteScroll(table, () => log.more(), { canLoadMore: () => log.hasMore, distance: 120 });

watch(
  () => log.selected,
  () => void nextTick(() => table.value?.querySelector('[data-on="true"]')?.scrollIntoView({ block: "nearest" })),
);

defineExpose({ focus: () => filters.value?.focus() });
</script>

<template>
  <div class="log" :data-short="isShort" data-region="review-git-log">
    <GitLogFilters ref="filters" />
    <p v-if="scope" class="scope mono-meta">{{ scope }}</p>
    <div ref="table" class="rows" role="list" aria-label="Commits">
      <p v-if="!log.rows.length && log.isFiltering" class="state-list">{{ none }}</p>
      <GitLogRow v-for="(row, at) in log.rows" :key="row.sha" :graph="graph[at]" :row="row" />
    </div>
  </div>
</template>

<style scoped>
.log {
  @apply flex min-h-0 flex-1 flex-col;
}

.log[data-short="true"] {
  @apply h-2/5 flex-none;
}

.scope {
  @apply m-0 flex-none truncate px-3.5 pt-1.5 pb-1 text-ink-secondary normal-case;
}

.rows {
  @apply min-h-0 flex-1 overflow-auto px-2 pb-1;
}
</style>
