<script lang="ts" setup>
import { Tag, Tooltip } from "@cela/design";
import type { DmResult, ThreadResult } from "~~/shared/types/search";

const { result } = defineProps<{ result: DmResult | ThreadResult }>();

const search = $search();
const sidecar = $sidecar();

const place = computed(() => Tasks.nameOf(sidecar.catalogue, SearchRows.slugOf(result, search.here)));
const isRemoved = computed(() => result.by !== "YOU" && !sidecar.sessionOf(result.by));

const isByMeaning = computed(() => result.kind === "thread" && result.byMeaning);
const meta = computed((): { label: string; tip?: string } | undefined => {
  if (result.kind === "dm")
    return { label: "direct message", tip: "Between two agents, and you can read it. It opens on their DMs" };
  if (result.inReply) return { label: "in a reply", tip: "The words are in a reply, and the thread opens on it" };
  return result.replies ? { label: plural(result.replies, "reply") } : undefined;
});
</script>

<template>
  <SearchRowFace :by="result.by" :name="result.who" />
  <span class="said">
    <span class="head">
      <span class="name" :data-removed="isRemoved">{{ result.who }}</span>
      <span v-if="result.kind === 'dm'" class="to">to {{ result.whom }}</span>
      <span class="to">in</span>
      <Tag class="in-slug" kind="channel">
        {{ place.name }}
        <span v-if="place.domain" class="domain">{{ place.domain }}</span>
      </Tag>
      <time class="meta">{{ When.stamp(result.at) }}</time>
      <span class="spacer" />
      <SearchRowMeaning v-if="isByMeaning" />
      <Tooltip v-else-if="meta" :label="meta.tip ?? ''" :open="meta.tip ? undefined : false">
        <span class="meta">{{ meta.label }}</span>
      </Tooltip>
    </span>
    <span class="line"><SearchRowHits :line="result.line" /></span>
  </span>
</template>

<style scoped>
.said {
  @apply flex min-w-0 flex-1 flex-col gap-0.5;
}

.head {
  @apply flex min-w-0 items-baseline gap-1.5;
}

.name {
  @apply flex-none ink-text-body font-medium tracking-tight whitespace-nowrap;
}

.name[data-removed="true"] {
  @apply text-ink-tertiary;
}

.to {
  @apply flex-none;
}

.in-slug {
  @apply min-w-0 flex-initial truncate font-medium;
}

.domain {
  @apply font-normal text-ink-secondary;
}

.meta {
  @apply flex-none ink-text-caption text-ink-tertiary tabular-nums;
}

.spacer {
  @apply flex-1;
}

.line {
  @apply line-clamp-2 ink-text-body leading-snug text-pretty text-ink-secondary;
}
</style>
