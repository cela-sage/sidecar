<script lang="ts" setup>
import { Bug, Ticket } from "@lucide/vue";

const { bug = false, size = "xs" } = defineProps<{ bug?: boolean; size?: "xs" | "sm" }>();
</script>

<template>
  <UiIcon class="kind" :aria-label="bug ? 'Bug' : 'Ticket'" :data-bug="bug" :icon="bug ? Bug : Ticket" :size="size" />
</template>

<style scoped>
.kind {
  @apply flex-none text-ink-tertiary;
}

.kind[data-bug="true"] {
  @apply text-danger;
}
</style>
