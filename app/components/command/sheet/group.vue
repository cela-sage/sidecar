<script lang="ts" setup>
const { count, title } = defineProps<{ count?: number; title: string }>();
</script>

<template>
  <div class="group">
    <span>{{ title }}</span>
    <span v-if="count">{{ count }}</span>
  </div>
</template>

<style scoped>
.group {
  @apply flex items-center gap-2 px-2 pt-3 pb-1 ink-label;
}
</style>
