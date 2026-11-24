<script lang="ts" setup>
import { Check, Pencil } from "@lucide/vue";
import type { TicketTab } from "~/stores/ticket";

interface EditorHandle {
  finish: () => Promise<boolean>;
}

const TABS: { label: string; value: TicketTab }[] = [
  { label: "Description", value: "description" },
  { label: "Comments", value: "comments" },
  { label: "Subtasks", value: "subtasks" },
  { label: "Handoff", value: "handoff" },
  { label: "Activity", value: "activity" },
];

const sc = useSidecar();
const ticket = $ticket();
const task = $task();
const editor = useTemplateRef<EditorHandle>("editor");
const isEditing = ref(false);

const meta = computed(() => ticket.meta);
const rail = computed(() => {
  const held = meta.value;
  if (!held) return [];
  const own = Tasks.railOf(sc.sessions.value, held.slug);
  return own.length || !held.task.team ? own : Tasks.railOf(sc.sessions.value, held.task.team);
});
const conversation = useHolder(
  () => rail.value,
  () => meta.value?.task.lead,
);
const canEdit = computed(() => ticket.tab === "description" && meta.value?.task.state === "backlog");
const isWriting = computed(() => isEditing.value && canEdit.value);
const isReview = computed(() => meta.value?.task.state === "review" || meta.value?.task.state === "finished");

const done = async (): Promise<void> => {
  if (!editor.value || (await editor.value.finish())) isEditing.value = false;
};

watch(
  () => ticket.slug,
  () => (isEditing.value = false),
);

void task.loadProjects();
</script>

<template>
  <section class="ticket" data-region="ticket" :data-aside="!!meta" :data-beside="!!ticket.beside">
    <template v-if="meta">
      <TicketList :meta="meta" />
      <div class="main">
        <TicketHead :is-refining="ticket.isLive" :meta="meta" />
        <TicketFields :meta="meta" />
        <div class="tabs">
          <UiSegmented v-model="ticket.tab" :options="TABS" variant="track" />
          <span class="grow" />
          <UiButton v-if="isWriting" aria-pressed="true" :icon="Check" size="xs" variant="secondary" @click="done">
            Done
          </UiButton>
          <UiButton v-else-if="canEdit" :icon="Pencil" size="xs" variant="ghost" @click="isEditing = true">
            Edit
          </UiButton>
        </div>
        <TicketDescriptionEditor v-if="isWriting" :key="meta.slug" ref="editor" :slug="meta.slug" />
        <TicketTabComments v-else-if="ticket.tab === 'comments'" :meta="meta" />
        <div v-else class="panel">
          <template v-if="ticket.tab === 'description'">
            <ArtifactReader v-if="conversation" :conversation="conversation" :slug="meta.slug" />
            <ArtifactFrame v-else :slug="meta.slug" />
          </template>
          <TicketTabSubtasks v-else-if="ticket.tab === 'subtasks'" :meta="meta" />
          <TicketTabHandoff v-else-if="ticket.tab === 'handoff'" :slug="meta.slug" />
          <TicketTabActivity v-else />
        </div>
      </div>
      <TicketBeside v-if="ticket.beside" :conversation="conversation" :slug="ticket.beside" />
      <TicketReview v-else-if="isReview" :meta="meta" />
      <TicketChat v-else :meta="meta" />
    </template>
    <UiStateMessage v-else align="center" class="missing">This ticket is not on the board.</UiStateMessage>
  </section>
</template>

<style scoped>
.ticket {
  @apply absolute inset-0 grid grid-cols-1 gap-2;
}

.ticket[data-aside="true"] {
  @apply grid-cols-[--spacing(66)_minmax(0,1fr)_--spacing(94)];
}

.ticket[data-aside="true"][data-beside="true"] {
  @apply grid-cols-[--spacing(66)_minmax(0,1fr)_minmax(0,1fr)];
}

.ticket[data-aside="true"] > * {
  @apply overflow-hidden rounded-2xl border-0 bg-raised shadow-sm;
}

.main {
  @apply flex min-h-0 min-w-0 flex-col;
}

.tabs {
  @apply flex h-11 flex-none items-center gap-2 border-b border-b-border px-3;
}

.grow {
  @apply flex-1;
}

.panel {
  @apply flex min-h-0 flex-1 flex-col overflow-y-auto pb-(--float-clear);
}

.missing {
  @apply self-center;
}
</style>
