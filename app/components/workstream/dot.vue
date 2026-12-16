<script lang="ts" setup>
import type { TaskLook } from "~/utils/workstream/look";

const { look, size = "md" } = defineProps<{ look: TaskLook; size?: "sm" | "md" }>();
</script>

<template>
  <span class="task-dot dot" aria-hidden="true" :data-look="look" :data-size="size" />
</template>

<style scoped>
.task-dot {
  @apply box-border;
}

.task-dot[data-size="sm"] {
  @apply size-1.5;
}

.task-dot[data-look="running"] {
  @apply breathe bg-invert;
}

.task-dot[data-look="waiting"] {
  @apply border-2 border-line-strong bg-transparent;
}

.task-dot[data-look="needs"] {
  @apply bg-danger;
}

.task-dot[data-look="archived"] {
  @apply bg-ink-tertiary;
}
</style>
