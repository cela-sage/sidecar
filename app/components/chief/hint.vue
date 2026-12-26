<script lang="ts" setup>
const chief = $chief();
const isNews = computed(() => chief.isUnseen || chief.isWaitedFor);
</script>

<template>
  <span v-if="isNews" class="dot" />
  <kbd v-else class="keys">⌘K</kbd>
</template>

<style scoped>
.dot {
  @apply mx-2 block size-2 rounded-full bg-ink;
}

.keys {
  @apply block ink-text-small font-medium text-ink-secondary;
}
</style>
