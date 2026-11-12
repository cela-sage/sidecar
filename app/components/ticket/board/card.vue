<script lang="ts" setup>
import { TicketBoard } from "~/utils/ticket/board";
import { Clock } from "@lucide/vue";
import type { TaskState } from "~~/shared/types/task";
import type { TaskMeta } from "~/utils/tasks";

const { meta } = defineProps<{ meta: TaskMeta }>();
const emit = defineEmits<{ open: []; sign: [] }>();

const WAITS: Partial<Record<TaskState, string>> = {
  blocked: "Waits on your answer",
  waiting: "Waits on someone else",
};

const boards = $boards();

const label = computed(() => TicketBoard.labelOf(meta));
const steps = computed(() => TicketBoard.reviewOf(meta));
const waits = computed(() => WAITS[meta.task.state]);
const isBacklog = computed(() => meta.task.state === "backlog");
const isDone = computed(() => meta.task.state === "finished");
const hasSteps = computed(() => steps.value.length > 0 && (meta.task.state === "review" || isDone.value));
const subtasks = computed(() => (meta.task.state === "running" ? TicketBoard.subtasksOf(boards.all, meta) : []));
const segmentsTip = computed(() => {
  const done = subtasks.value.filter((one) => one.status === "completed").length;
  return `${done} of ${plural(subtasks.value.length, "subtask")} done`;
});
</script>

<template>
  <article class="card" :data-needs="TicketBoard.waitsOnYou(meta)">
    <header class="head">
      <TicketKind :bug="!!meta.task.bug" />
      <span v-if="meta.task.team" class="team mono-meta">#{{ meta.task.team }}</span>
      <span class="grow" />
      <TicketPriority v-if="meta.task.priority" :level="meta.task.priority" />
    </header>
    <button class="title plain-button focusable" type="button" :data-tip="Tasks.tipOf(meta)" @click="emit('open')">
      {{ meta.title }}
    </button>
    <div v-if="waits" class="track">
      <UiIcon :icon="Clock" size="xs" />
      <span class="wait">{{ waits }}</span>
    </div>
    <div v-else-if="hasSteps" class="track">
      <TicketSteps :steps="steps" />
    </div>
    <div v-else-if="subtasks.length" class="track segments" :data-tip="segmentsTip">
      <i v-for="one in subtasks" :key="one.id" class="segment" :data-status="one.status" />
    </div>
    <footer v-if="isBacklog || isDone" class="foot">
      <UiBadge v-if="isBacklog" size="xs" :tone="label.tone">{{ label.name }}</UiBadge>
      <span class="grow" />
      <UiButton
        v-if="isDone"
        data-tip="Your sign-off takes it off the board"
        size="xs"
        variant="outline"
        @click="emit('sign')"
      >
        Sign off
      </UiButton>
    </footer>
  </article>
</template>

<style scoped>
.card {
  @apply flex min-w-0 flex-none flex-col gap-2 rounded-box border border-border bg-raised p-3 shadow-sm transition-shadow duration-(--duration-press) ease-out hover:shadow-md;
}

.card[data-needs="true"] {
  @apply border-transparent bg-error-soft;
}

.head,
.track,
.foot {
  @apply flex min-w-0 items-center gap-1.5 text-muted;
}

.head {
  @apply min-h-4;
}

.team {
  @apply min-w-0 truncate text-subtle;
}

.grow {
  @apply flex-1;
}

.title {
  @apply line-clamp-2 border-0 bg-transparent p-0 text-left typo-body font-medium text-fg hover:underline;
}

.wait {
  @apply min-w-0 truncate typo-caption;
}

.foot {
  @apply min-h-5;
}

.segments {
  @apply h-4 gap-0.5;
}

.segment {
  @apply h-1 min-w-0 flex-1 rounded-full bg-border-strong;
}

.segment[data-status="in_progress"] {
  @apply bg-secondary;
}

.segment[data-status="completed"] {
  @apply bg-success;
}
</style>
