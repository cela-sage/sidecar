<script lang="ts" setup>
const { text, value } = defineProps<{ text: string; value: number }>();
</script>

<template>
  <div class="part">
    <span class="head">
      <span>{{ text.trim() }}</span>
      <span class="share">{{ value }}%</span>
    </span>
    <ProgressBar class="bar" :label="text.trim()" :share="value / 100" />
  </div>
</template>

<style scoped>
.part {
  @apply flex w-102 max-w-full flex-col gap-2;
}

.head {
  @apply flex items-baseline justify-between gap-4 ink-text-body-strong;
}

.share {
  @apply text-ink-secondary tabular-nums;
}

.bar {
  --heat: var(--ink-who, var(--ink));
}
</style>
