<script lang="ts" setup>
import { Tooltip } from "@cela/design";

const { text } = defineProps<{ text: string }>();
</script>

<template>
  <p class="assigned">
    <Tooltip label="This chat started empty, with only what it remembers from the one above">
      <span>{{ text }}</span>
    </Tooltip>
  </p>
</template>

<style scoped>
.assigned {
  @apply m-0 flex items-center gap-3 self-stretch py-3 ink-text-small text-ink-tertiary;

  &::before,
  &::after {
    @apply h-px flex-1 bg-line content-[''];
  }
}
</style>
