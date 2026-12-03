<script lang="ts" setup>
import { Clock } from "@lucide/vue";
import { useResizeObserver } from "@vueuse/core";
import type { Speaker } from "~/utils/channel-cast";
import type { TaskMeta } from "~/utils/tasks";
import { TicketBoard } from "~/utils/ticket/board";
import type { LiveSession } from "~~/shared/types/session";
import type { TaskState } from "~~/shared/types/task";
import { Titles } from "~~/shared/utils/titles";

const { meta } = defineProps<{ meta: TaskMeta }>();
const emit = defineEmits<{ open: []; sign: [] }>();

const WAITS: Partial<Record<TaskState, string>> = {
  blocked: "Waits on your answer",
  waiting: "Waits on someone else",
};

const sc = useSidecar();
const boards = $boards();
const slug = useTemplateRef<HTMLElement>("slug");
const isSlugClipped = ref(false);

const label = computed(() => TicketBoard.labelOf(meta));
const steps = computed(() => TicketBoard.reviewOf(meta));
const waits = computed(() => WAITS[meta.task.state]);
const isBacklog = computed(() => meta.task.state === "backlog");
const isDone = computed(() => meta.task.state === "finished");
const hasSteps = computed(() => steps.value.length > 0 && (meta.task.state === "review" || isDone.value));
const subtasks = computed(() => (meta.task.state === "running" ? TicketBoard.subtasksOf(boards.all, meta) : []));
const subtasksSay = computed(() => {
  const done = subtasks.value.filter((one) => one.status === "completed").length;
  return `${done} of ${plural(subtasks.value.length, "subtask")} done`;
});
const children = computed(() => TicketBoard.childrenOf(sc.catalogue.value, meta.slug));
const signed = computed(() => children.value.filter((one) => one.task.state === "archived").length);
const childrenSay = computed(() => `${signed.value} of ${plural(children.value.length, "subtask")} signed off`);

useResizeObserver(slug, ({ 0: entry }) => {
  const one = entry?.target;
  isSlugClipped.value = !!one && one.scrollWidth > one.clientWidth + 1;
});

const statusOf = ({ task }: TaskMeta): string => {
  if (task.state === "archived") return "completed";
  return task.state === "backlog" || task.state === "todo" ? "pending" : "in_progress";
};

const speakerOf = (session: LiveSession): Speaker => ({
  key: session.key,
  kind: "agent",
  name: session.agent?.name ?? nameOf(session),
  work: "",
  isMember: false,
  presence: session.presence,
  ...(session.agent ? { face: session.agent } : {}),
});

const lead = computed(() => {
  const { team } = meta.task;
  const seat = team
    ? Tasks.railOf(sc.sessions.value, team).find((one) => Titles.parse(nameOf(one))?.role === "AL")
    : undefined;
  return seat ? speakerOf(seat) : undefined;
});
const owners = computed(() =>
  [...new Set(subtasks.value.flatMap((one) => one.owner ?? []))].flatMap((key) => {
    const session = sc.sessions.value.find((one) => one.key === key);
    return session ? [speakerOf(session)] : [];
  }),
);
</script>

<template>
  <article class="card" :data-needs="TicketBoard.waitsOnYou(meta)">
    <header class="head">
      <TicketKind :bug="!!meta.task.bug" />
      <span ref="slug" class="slug" :data-tip="isSlugClipped ? meta.slug : undefined">{{ meta.slug }}</span>
      <span class="grow" />
      <TicketPriority v-if="meta.task.priority" :level="meta.task.priority" />
    </header>
    <button class="open plain-button focusable" type="button" :data-tip="Tasks.tipOf(meta)" @click="emit('open')">
      <span class="title ink-text-body-strong">{{ meta.title }}</span>
    </button>
    <div v-if="children.length" class="track">
      <span class="segments" role="img" :aria-label="childrenSay" :data-tip="childrenSay">
        <i v-for="one in children" :key="one.slug" :data-status="statusOf(one)" />
      </span>
      <span class="count ink-text-caption">{{ signed }}/{{ children.length }}</span>
    </div>
    <div v-else-if="subtasks.length" class="track">
      <span class="segments" role="img" :aria-label="subtasksSay" :data-tip="subtasksSay">
        <i v-for="one in subtasks" :key="one.id" :data-status="one.status" />
      </span>
      <span class="faces">
        <ChannelFace v-for="one in owners" :key="one.key" is-bare :size="16" :speaker="one" />
      </span>
    </div>
    <div v-else-if="waits" class="track" :data-tip="waits">
      <UiIcon :icon="Clock" size="xs" />
      <span class="wait ink-text-caption">{{ waits }}</span>
    </div>
    <div v-else-if="hasSteps" class="track">
      <TicketPills :steps="steps" />
    </div>
    <footer class="foot">
      <UiBadge v-if="isBacklog" size="xs" :tone="label.tone">{{ label.name }}</UiBadge>
      <span v-if="meta.task.team" class="team ink-text-caption">#{{ meta.task.team }}</span>
      <span class="grow" />
      <ChannelFace v-if="lead" is-bare :size="16" :speaker="lead" />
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
  @apply flex min-w-0 flex-none flex-col gap-2 rounded-xl bg-surface p-3 transition-shadow duration-instant ease-out hover:shadow-float;
}

.card[data-needs="true"] {
  @apply bg-surface-raised;
}

.card[draggable="true"] {
  @apply cursor-grab;
}

.card[data-ghost="true"] {
  @apply opacity-50;
}

.head,
.foot,
.track {
  @apply flex min-w-0 items-center gap-1.5 text-ink-secondary;
}

.head {
  @apply min-h-4;
}

.foot,
.track {
  @apply min-h-5;
}

.slug {
  @apply min-w-0 truncate ink-text-meta font-mono leading-4;
}

.track {
  @apply gap-2;
}

.grow {
  @apply flex-1;
}

.open {
  @apply block w-full rounded-sm border-0 bg-transparent p-0 text-left;
}

.title {
  @apply line-clamp-2 text-ink;
}

.open:hover .title {
  @apply underline underline-offset-4;
}

.segments {
  @apply flex min-w-0 flex-1 gap-0.5;
}

.segments i {
  @apply h-1 flex-1 rounded-full bg-line-strong;
}

.segments i[data-status="in_progress"] {
  @apply bg-invert;
}

.segments i[data-status="completed"] {
  @apply bg-success;
}

.faces {
  @apply inline-flex flex-none;
}

.count {
  @apply flex-none tabular-nums;
}

.faces > :deep(* + *) {
  @apply -ml-1;
}

.wait {
  @apply min-w-0 flex-1 truncate;
}

.team {
  @apply min-w-0 truncate;
}
</style>
