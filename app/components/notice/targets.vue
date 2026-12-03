<script lang="ts" setup>
import type { TargetLine } from "~/utils/notice-cards";

const SHOWN = 4;

const { isOpen, rows } = defineProps<{ isOpen: boolean; rows: TargetLine[] }>();
const emit = defineEmits<{ more: [] }>();

const shown = computed(() => (isOpen ? rows : rows.slice(0, SHOWN)));
const left = computed(() => rows.length - SHOWN);
</script>

<template>
  <ul class="rows" aria-label="What goes">
    <li v-for="row in shown" :key="row.key" class="row" :data-gone="!!row.gone">
      <ChannelFace v-if="row.speaker" :size="20" :speaker="row.speaker" />
      <span v-else class="glyph" aria-hidden="true">#</span>
      <span class="name">{{ row.name }}</span>
      <span class="sub">{{ row.gone ?? row.sub }}</span>
    </li>
    <li v-if="left > 0 && !isOpen" class="row">
      <button class="more plain-button focusable" data-tip="Show every one" type="button" @click="emit('more')">
        {{ left }} more
      </button>
    </li>
  </ul>
</template>

<style scoped>
.rows {
  @apply m-0 flex min-h-0 flex-none list-none flex-col rounded-lg bg-surface-raised p-0.5;
}

.row {
  @apply flex h-7.5 flex-none items-center gap-2 px-1.5;
}

.row[data-gone="true"] {
  @apply opacity-50;
}

.row[data-gone="true"] .name {
  @apply line-through;
}

.glyph {
  @apply inline-flex size-5 flex-none items-center justify-center rounded-md bg-surface ink-text-caption font-medium text-ink-secondary;
}

.name {
  @apply max-w-3/5 flex-none truncate ink-text-caption font-medium;
}

.sub {
  @apply min-w-0 flex-1 overflow-hidden ink-text-caption whitespace-nowrap text-ink-secondary;
  mask-image: linear-gradient(to right, black calc(100% - 16px), transparent);
}

.more {
  @apply border-0 bg-transparent p-0 ink-text-caption font-medium text-ink hover:text-ink;
}
</style>
