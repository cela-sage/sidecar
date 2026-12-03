<script lang="ts" setup>
import { Icon } from "@cela/design";

const { bug = false, size = "xs" } = defineProps<{ bug?: boolean; size?: "xs" | "sm" }>();
</script>

<template>
  <span class="kind" :aria-label="bug ? 'Bug' : 'Ticket'" :data-bug="bug" role="img">
    <Icon :name="bug ? 'bug' : 'ticket'" :size="size === 'sm' ? 14 : 12" />
  </span>
</template>

<style scoped>
.kind {
  @apply flex-none text-ink-tertiary;
}

.kind[data-bug="true"] {
  @apply text-danger;
}
</style>
