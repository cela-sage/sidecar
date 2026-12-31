<script lang="ts" setup>
const {
  description,
  isMain = false,
  label,
  mark,
  svg,
} = defineProps<{
  description?: string;
  isMain?: boolean;
  label: string;
  mark?: string;
  svg: string;
}>();

// The first of two widths counts, so the drawing fills its tile whatever its agent wrote.
const drawn = computed(() => svg.replace("<svg", '<svg width="100%"'));
</script>

<template>
  <button class="tile focusable" type="button">
    <span class="picture" inert><MarkdownVisual kind="svg" :text="drawn" /></span>
    <span class="label" :data-main="isMain">{{ label }}</span>
    <span class="more">
      <span v-if="description">{{ description }}</span>
      <span v-if="mark">{{ mark }}</span>
    </span>
  </button>
</template>

<style scoped>
.tile {
  @apply row-span-3 m-0 grid min-w-0 cursor-pointer grid-cols-1 grid-rows-subgrid gap-y-1.5 border-0 bg-transparent p-0 text-ink;
}

.tile:disabled {
  @apply cursor-default;
}

.picture {
  @apply pointer-events-none flex items-center justify-center rounded-lg bg-surface p-2.5;
}

.picture :deep(.visual) {
  @apply w-full max-w-32;
}

.picture :deep(.visual[data-holds]) {
  @apply rounded-none bg-transparent p-0;
}

.label {
  @apply answer rounded-xl px-3 py-2 text-center font-medium wrap-anywhere;
}

.more {
  @apply flex flex-col px-1 text-center ink-text-small text-pretty text-ink-secondary;
}
</style>
