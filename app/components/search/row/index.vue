<script lang="ts" setup>
import { Icon, ListRow } from "@cela/design";
import type { SearchRow } from "~/utils/search";

const { row } = defineProps<{ row: SearchRow }>();

const search = $search();
</script>

<template>
  <div v-if="row.type === 'head'" class="head">
    {{ row.label }}
    <span>{{ row.count }}</span>
  </div>

  <div v-else-if="row.type === 'hint'" class="hint">
    <Icon class="hint-icon" name="listFilter" :size="14" />
    <span class="token">{{ row.token }}</span>
    <span class="note">{{ row.note }}</span>
  </div>

  <ListRow v-else-if="row.type === 'more'" class="more" @click="search.pick(row)">{{ row.label }}</ListRow>

  <div
    v-else
    :aria-selected="search.isSelected(row)"
    class="row"
    :data-selected="search.isSelected(row)"
    :data-type="row.type"
    role="option"
    @click="search.pick(row)"
  >
    <SearchRowAgent v-if="row.type === 'agent'" :result="row.result" />
    <SearchRowChannel v-else-if="row.type === 'channel'" :result="row.result" />
    <SearchRowDecision v-else-if="row.type === 'decision'" :result="row.result" />
    <SearchRowThread v-else-if="row.type === 'thread'" :result="row.result" />
    <SearchRowPlace v-else-if="row.type === 'place'" :place="row.place" />
    <SearchRowWords v-else :name="row.label">
      <template #lead>
        <Icon v-if="row.isYou" class="lead" name="user" :size="14" />
        <ChannelHash v-else-if="row.chip.key === 'in'" class="lead" :slug="row.chip.value" />
      </template>
      {{ row.note }}
    </SearchRowWords>
  </div>
</template>

<style scoped>
.head {
  @apply flex items-center gap-2 px-2.5 pt-3 pb-1 ink-label text-ink-tertiary;
}

.hint {
  @apply flex min-h-8.5 items-center gap-2.5 px-2.5;
}

.hint-icon {
  @apply flex-none text-ink-tertiary;
}

.token {
  @apply flex-none ink-text-meta whitespace-nowrap text-ink;
}

.note {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}

.more {
  @apply pl-11 ink-text-caption font-medium text-ink-secondary;
}

.row {
  @apply box-border flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5;
}

.row:not([data-type="decision"], [data-type="thread"]) {
  @apply min-h-9.5;
}

.row[data-type="decision"],
.row[data-type="thread"] {
  @apply items-start py-1.75;
}

.row[data-selected="true"],
.row:hover {
  @apply bg-line;
}

.lead {
  @apply flex-none text-ink-secondary;
}
</style>
