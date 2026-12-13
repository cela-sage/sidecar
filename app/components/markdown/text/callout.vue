<script lang="ts" setup>
import { Icon } from "@cela/design";

const { tone } = defineProps<{ tone?: "accent" | "error" | "info" | "success" | "warning" }>();
</script>

<template>
  <div class="callout" :data-tone="tone">
    <Icon class="mark" name="lightbulb" :size="16" />
    <div class="body"><slot /></div>
  </div>
</template>

<style scoped>
.callout {
  @apply mb-[1lh] flex gap-2.5 rounded-lg bg-surface-raised px-3.5 py-3;
}

.mark {
  @apply mt-0.75 flex-none text-ink-secondary;
}

.callout[data-tone="error"] .mark {
  @apply text-danger;
}

.callout[data-tone="success"] .mark {
  @apply text-success;
}

.body {
  @apply min-w-0;
}

.body :deep(> :last-child) {
  @apply mb-0;
}
</style>
