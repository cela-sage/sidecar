<script lang="ts" setup>
import type { TaskLook } from "~/utils/workstream/look";

const { look } = defineProps<{ look: TaskLook }>();
</script>

<template>
  <span class="task-dot dot" aria-hidden="true" :data-look="look" />
</template>

<style scoped>
.task-dot {
  @apply box-border;
}

.task-dot[data-look="running"] {
  @apply ink-breathe bg-invert;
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
