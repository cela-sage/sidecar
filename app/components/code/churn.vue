<script lang="ts" setup>
import type { CodeFile } from "~~/shared/types/code";

const { file } = defineProps<{ file?: CodeFile }>();
</script>

<template>
  <span class="churn">
    <span v-if="file?.added" class="added">+{{ file.added }}</span>
    <span v-if="file?.removed" class="removed">−{{ file.removed }}</span>
  </span>
</template>

<style scoped>
.churn {
  @apply inline-flex flex-none gap-1.5 ink-text-small tabular-nums;
}

.added {
  @apply text-success;
}

.removed {
  @apply text-danger;
}
</style>
