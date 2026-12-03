<script lang="ts" setup>
import { BoardCard, type Agent } from "@cela/design";
import type { TaskMeta } from "~/utils/tasks";
import { TicketBoard } from "~/utils/ticket/board";
import type { LiveSession } from "~~/shared/types/session";
import { Titles } from "~~/shared/utils/titles";

const { meta } = defineProps<{ meta: TaskMeta }>();
const emit = defineEmits<{ open: [] }>();

const sc = useSidecar();
const boards = $boards();

const agentOf = (session: LiveSession): Agent => {
  const role = Titles.parse(nameOf(session))?.role;
  return {
    name: session.agent?.name ?? nameOf(session),
    rank: rankOf(role),
    state: session.presence === "online" ? "working" : "idle",
  };
};

const lead = computed(() => {
  const { team } = meta.task;
  if (!team) return undefined;
  const seat = Tasks.railOf(sc.sessions.value, team).find((one) => Titles.parse(nameOf(one))?.role === "AL");
  return seat ? agentOf(seat) : undefined;
});

const subtasks = computed(() => (meta.task.state === "running" ? TicketBoard.subtasksOf(boards.all, meta) : []));
const children = computed(() => TicketBoard.childrenOf(sc.catalogue.value, meta.slug));

const team = computed(() => {
  if (meta.task.team) return `# ${meta.task.team}`;
  return meta.task.domain ? deslug(meta.task.domain) : "No team yet";
});

const badge = computed(() => {
  const { state } = meta.task;
  if (state === "backlog" || state === "todo") {
    const { name } = TicketBoard.labelOf(meta);
    return `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
  }
  const steps = TicketBoard.reviewOf(meta);
  const qa = steps.find((one) => one.key === "qa");
  return state === "review" && qa?.state === "done" ? "QA passed" : undefined;
});

const doing = computed(() => {
  const now = subtasks.value.find((one) => one.status === "in_progress");
  if (!now) return undefined;
  const session = sc.sessions.value.find((one) => one.key === now.owner);
  const agent = session ? agentOf(session) : lead.value;
  const text =
    agent && now.doing
      ? `${agent.name} is ${now.doing.charAt(0).toLowerCase()}${now.doing.slice(1)}`
      : `${now.subject.charAt(0).toUpperCase()}${now.subject.slice(1)}`;
  return { ...(agent ? { agent } : {}), text };
});

const needs = computed(() => {
  const { state, review } = meta.task;
  if (state === "blocked")
    return { verb: "Answer", ...(lead.value ? { note: `${lead.value.name} asked a question` } : {}) };
  return state === "review" && review === "you" ? { verb: "Sign off" } : undefined;
});

const count = computed(() => {
  if (children.value.length) {
    const signed = children.value.filter((one) => one.task.state === "archived").length;
    return `${signed}/${children.value.length} subtasks`;
  }
  if (!subtasks.value.length) return undefined;
  const done = subtasks.value.filter((one) => one.status === "completed").length;
  return `${done}/${subtasks.value.length} steps`;
});

const agents = computed(() => (lead.value && !doing.value ? [lead.value] : []));
</script>

<template>
  <BoardCard
    class="card focusable"
    :agents="agents"
    :badge="badge"
    :doing="doing"
    :meta="count"
    :needs="needs"
    role="button"
    :team="team"
    :title="meta.title"
    @click="emit('open')"
    @keydown.enter.prevent="emit('open')"
    @keydown.space.prevent="emit('open')"
  />
</template>

<style scoped>
.card {
  @apply cursor-pointer;
}

.card[draggable="true"] {
  @apply cursor-grab;
}

.card[data-ghost="true"] {
  @apply opacity-50;
}
</style>
