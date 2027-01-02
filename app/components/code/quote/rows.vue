<script lang="ts" setup>
import type { CodeToken } from "~/composables/code";

const {
  from,
  hasRoom = false,
  last,
} = defineProps<{ last: number; lines: CodeToken[][]; from?: number; hasRoom?: boolean }>();

const isNumbered = computed(() => hasRoom || !!from);
const digits = computed(() => Math.max(String(last).length, 2));
</script>

<template>
  <div class="rows" :style="{ '--digits': digits }">
    <div v-for="(line, at) in lines" :key="at" class="row">
      <span v-if="isNumbered" class="number" aria-hidden="true">{{ from && from + at }}</span>
      <code class="text">
        <span v-for="(part, index) in line" :key="index" :style="{ color: part.color }">{{ part.text }}</span>
      </code>
    </div>
  </div>
</template>

<style scoped>
.rows {
  @apply flex min-w-0 flex-col;
}

.row {
  @apply flex min-w-0 gap-3;
}

.number {
  @apply w-[calc(var(--digits)*1ch)] flex-none text-right ink-text-code text-ink-tertiary select-none;
}

.text {
  @apply min-w-0 ink-text-code wrap-anywhere whitespace-pre-wrap text-ink;
}
</style>
