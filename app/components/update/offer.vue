<script lang="ts" setup>
const { ask, isWorking = false, name } = defineProps<{ ask: string; isWorking?: boolean; name: string }>();
</script>

<template>
  <div class="offer">
    <span class="name">{{ name }}</span>
    <span class="ask" :data-works="isWorking">{{ ask }}</span>
    <slot />
  </div>
</template>

<style scoped>
.offer {
  @apply flex min-w-0 flex-col items-start gap-0.5;
}

.name {
  @apply ink-text-body text-pretty;
}

.ask {
  @apply ink-text-small text-pretty text-ink-secondary;
}

.ask[data-works="true"] {
  @apply ink-breathe;
}

.offer > :deep(button) {
  @apply mt-1.5;
}
</style>
