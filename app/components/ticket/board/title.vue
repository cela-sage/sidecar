<script lang="ts" setup>
import { ChevronRight } from "@lucide/vue";

const ticket = $ticket();
const task = $task();

const project = computed(() => task.projects.find((one) => one.key === ticket.project));
</script>

<template>
  <span class="title">
    <span class="typo-body font-semibold">{{ project?.name ?? ticket.project }}</span>
    <UiIcon :icon="ChevronRight" size="xs" />
    <button v-if="ticket.meta" class="crumb plain-button typo-body focusable" type="button" @click="ticket.toBoard()">
      Board
    </button>
    <span v-else class="typo-body">Board</span>
    <template v-if="ticket.meta">
      <UiIcon :icon="ChevronRight" size="xs" />
      <span class="here typo-body">{{ ticket.meta.title }}</span>
    </template>
  </span>
</template>

<style scoped>
.title {
  @apply flex min-w-0 items-center gap-1.5 text-muted;
}

.crumb {
  @apply border-0 bg-transparent p-0 text-muted hover:text-fg;
}

.here {
  @apply min-w-0 truncate text-fg;
}
</style>
