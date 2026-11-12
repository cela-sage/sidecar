<script lang="ts" setup>
import { TicketBoard } from "~/utils/ticket/board";
import { Check } from "@lucide/vue";
import type { TaskMeta } from "~/utils/tasks";

const { meta } = defineProps<{ meta: TaskMeta }>();

const sc = useSidecar();
const boards = $boards();

const tasks = computed(() => TicketBoard.subtasksOf(boards.all, meta));

const ownerOf = (key: string): string => {
  const session = sc.sessions.value.find((one) => one.key === key);
  return session ? (session.agent?.name ?? nameOf(session)) : key;
};
</script>

<template>
  <section class="subtasks" aria-label="Subtasks of this ticket">
    <UiStateMessage v-if="!tasks.length" align="center">
      The lead splits the ticket into subtasks when it takes it.
    </UiStateMessage>
    <div v-for="task in tasks" :key="task.id" class="row" :data-status="task.status">
      <span class="node" aria-hidden="true">
        <UiIcon v-if="task.status === 'completed'" :icon="Check" size="xs" />
        <span v-else-if="task.status === 'in_progress'" class="spinner" />
      </span>
      <span class="subject typo-body">{{ task.subject }}</span>
      <span v-if="task.owner" class="owner mono-meta">{{ ownerOf(task.owner) }}</span>
    </div>
  </section>
</template>

<style scoped>
.subtasks {
  @apply mx-auto flex w-full max-w-190 flex-col gap-0.5 px-4 py-4;
}

.row {
  @apply flex min-w-0 items-center gap-3 rounded-lg px-3 py-2;
}

.node {
  @apply grid size-4 flex-none place-items-center rounded-full border border-dashed border-border-strong text-success-content;
}

.row[data-status="completed"] .node {
  @apply border-solid border-success bg-success;
}

.row[data-status="in_progress"] .node {
  @apply border-transparent;
}

.subject {
  @apply min-w-0 flex-1 truncate;
}

.row[data-status="completed"] .subject {
  @apply text-muted;
}

.owner {
  @apply flex-none text-subtle;
}
</style>
