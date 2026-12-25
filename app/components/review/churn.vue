<script lang="ts" setup>
const { added, removed } = defineProps<{ added: number; removed: number }>();
</script>

<template>
  <span class="churn" :aria-label="`${plural(added, 'line')} added, ${removed} removed`">
    <span v-if="added || !removed" class="added">+{{ added }}</span>
    <span v-if="removed" class="removed">−{{ removed }}</span>
  </span>
</template>

<style scoped>
.churn {
  @apply inline-flex flex-none gap-1.5 tabular-nums;
}

.added {
  @apply text-success;
}

.removed {
  @apply text-danger;
}
</style>
