<script lang="ts" setup>
const { detail, title } = defineProps<{ detail: string; title: string }>();
const emit = defineEmits<{ open: [] }>();
</script>

<template>
  <button class="row plain-button focusable" type="button" @click="emit('open')">
    <span class="mark"><slot /></span>
    <span class="words">
      <span class="title">{{ title }}</span>
      <span class="detail">{{ detail }}</span>
    </span>
  </button>
</template>

<style scoped>
.row {
  @apply box-border flex w-full min-w-0 items-center gap-3 rounded-lg border-0 bg-(--ink-fill,var(--surface-raised)) px-3 py-2.5 text-left text-ink transition-colors duration-quick ease-out;
}

.row:hover {
  @apply bg-line;
}

.mark {
  @apply flex w-7 flex-none justify-center text-ink-secondary;
}

.words {
  @apply flex min-w-0 flex-1 flex-col;
}

.title {
  @apply truncate ink-text-body-strong;
}

.detail {
  @apply truncate ink-text-small text-ink-secondary;
}
</style>
