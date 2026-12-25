<script lang="ts" setup>
import type { ChannelResult } from "~~/shared/types/search";

const { result } = defineProps<{ result: ChannelResult }>();

const sidecar = $sidecar();
const task = $task();

const found = computed(() => Tasks.withDomains(sidecar.catalogue).find((one) => one.slug === result.slug)?.task);
const place = computed(() => Tasks.nameOf(sidecar.catalogue, result.slug));
const where = computed(() => {
  if (result.slug === task.slug) return "open now";
  const key = found.value?.project;
  return task.projects.find((one) => one.key === key)?.name ?? key;
});
</script>

<template>
  <SearchRowWords :domain="place.domain" :name="place.name" :where="where">
    <template #lead><ChannelHash class="hash" :slug="result.slug" /></template>
    <template #tag>
      <span v-if="found?.state === 'archived'" class="chip">Archived</span>
    </template>
    {{ result.title === place.name ? "" : result.title }}
  </SearchRowWords>
</template>

<style scoped>
.hash {
  @apply text-ink-secondary;
}

.chip {
  @apply flex-none rounded-full bg-surface-raised px-1.25 py-px ink-text-meta font-medium tracking-wide text-ink-secondary uppercase;
}
</style>
