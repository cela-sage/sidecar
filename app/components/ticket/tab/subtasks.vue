<script lang="ts" setup>
import { Icon } from "@cela/design";
import { TicketBoard } from "~/utils/ticket/board";
import type { TaskMeta } from "~/utils/tasks";

const { meta } = defineProps<{ meta: TaskMeta }>();

const sc = useSidecar();
const boards = $boards();
const nav = $nav();

const children = computed(() => TicketBoard.childrenOf(sc.catalogue.value, meta.slug));
const tasks = computed(() => TicketBoard.subtasksOf(boards.all, meta));

const ownerOf = (key: string): string => {
  const session = sc.sessions.value.find((one) => one.key === key);
  return session ? (session.agent?.name ?? nameOf(session)) : key;
};

const statusOf = ({ task }: TaskMeta): string => {
  if (task.state === "finished" || task.state === "archived") return "completed";
  return task.state === "running" ? "in_progress" : "pending";
};
</script>

<template>
  <section class="subtasks" aria-label="Subtasks of this ticket">
    <p v-if="!children.length && !tasks.length" class="state">
      {{
        meta.task.team
          ? "The lead splits the ticket into subtasks when it takes it."
          : "The Domain Lead splits it into one ticket per team."
      }}
    </p>
    <button
      v-for="child in children"
      :key="child.slug"
      class="row child plain-button focusable"
      type="button"
      :data-status="statusOf(child)"
      @click="nav.go({ kind: 'ticket', slug: child.slug })"
    >
      <span class="node" aria-hidden="true">
        <Icon v-if="statusOf(child) === 'completed'" name="check" :size="12" />
        <span v-else-if="statusOf(child) === 'in_progress'" class="dot breathe" />
      </span>
      <span class="subject ink-text-body">{{ child.title }}</span>
      <span class="owner mono-meta">{{
        child.task.team ? Tasks.titleOf(sc.catalogue.value, child.task.team) : "no team"
      }}</span>
      <span class="owner ink-text-caption">{{ TicketBoard.stateNameOf(child.task.state) }}</span>
    </button>
    <div v-for="task in tasks" :key="task.id" class="row" :data-status="task.status">
      <span class="node" aria-hidden="true">
        <Icon v-if="task.status === 'completed'" name="check" :size="12" />
        <span v-else-if="task.status === 'in_progress'" class="dot breathe" />
      </span>
      <span class="subject ink-text-body">{{ task.subject }}</span>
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

.child {
  @apply border-0 bg-transparent text-left hover:bg-surface-raised;
}

.node {
  @apply grid size-4 flex-none place-items-center rounded-full border border-dashed border-line-strong text-canvas;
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
  @apply text-ink-secondary;
}

.owner {
  @apply flex-none text-ink-tertiary;
}

.state {
  @apply state-line text-center;
}

.dot {
  @apply size-1.5 rounded-full bg-ink-tertiary;
}
</style>
