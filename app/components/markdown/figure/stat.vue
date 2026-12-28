<script lang="ts" setup>
const { text, value } = defineProps<{ text: string; value: string }>();
</script>

<template>
  <div class="part">
    <span class="value">{{ value }}</span>
    <span v-if="text.trim()" class="counts">{{ text.trim() }}</span>
  </div>
</template>

<style scoped>
.part {
  @apply flex min-w-34 flex-col pt-1;
}

.value {
  @apply ink-text-display tabular-nums;
}

.counts {
  @apply ink-text-small text-ink-secondary;
}
</style>
