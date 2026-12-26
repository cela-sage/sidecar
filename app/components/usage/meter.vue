<script lang="ts" setup>
const { about, label, share, value } = defineProps<{ about?: string; label: string; share?: number; value: string }>();
</script>

<template>
  <span class="meter">
    <span class="words">
      <span class="label">{{ label }}</span>
      <span v-if="about" class="about">{{ about }}</span>
      <span class="value">{{ value }}</span>
    </span>
    <ProgressBar v-if="share !== undefined" :label="label" :share="share" />
  </span>
</template>

<style scoped>
.meter {
  @apply flex w-full min-w-0 flex-col gap-2;
}

.words {
  @apply flex min-w-0 items-center gap-2.5 ink-text-small;
}

.label {
  @apply flex-none text-ink;
}

.about {
  @apply min-w-0 truncate text-ink-tertiary;
}

.value {
  @apply ml-auto flex-none text-ink-secondary tabular-nums;
}
</style>
