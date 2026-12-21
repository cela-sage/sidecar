<script lang="ts" setup>
import { AskCard, Button, StatusLine, Tabs } from "@cela/design";
import { Workstreams } from "~~/shared/utils/workstream/name";
import { useShortcuts } from "~/composables/chrome/shortcut";
import type { TicketTab } from "~/stores/ticket";
import { TicketBoard } from "~/utils/ticket/board";

interface EditorHandle {
  finish: () => Promise<boolean>;
}

const sc = useSidecar();
const ticket = $ticket();
const boardAssistant = $boardAssistant();
const task = $task();
const editor = useTemplateRef<EditorHandle>("editor");
const isEditing = ref(false);
const isFull = ref(false);

const meta = computed(() => ticket.meta);
const rail = computed(() => {
  const held = meta.value;
  if (!held) return [];
  const own = Tasks.railOf(sc.sessions.value, held);
  return own.length || !held.task.team ? own : Tasks.railOf(sc.sessions.value, held.task.team);
});
const conversation = useHolder(
  () => rail.value,
  () => meta.value?.task.lead,
);
const canEdit = computed(() => ticket.tab === "description" && meta.value?.task.state === "backlog");
const isWriting = computed(() => isEditing.value && canEdit.value);
const isReview = computed(() => meta.value?.task.state === "review" || meta.value?.task.state === "finished");

const tabs = computed((): { id: TicketTab; label: string; count?: number }[] => {
  const held = meta.value;
  if (!held) return [];
  const comments = ticket.comments.length;
  const hasSubtasks = TicketBoard.childrenOf(sc.catalogue.value, held.slug).length > 0 || held.task.state === "running";
  const hasHandoff = held.task.state === "review" || held.task.state === "finished";
  const hasQa =
    sc.catalogue.value.some((one) => one.slug === Workstreams.qaOf(held.slug)) ||
    (hasHandoff && !!held.task.testing?.includes("qa"));
  return [
    { id: "description", label: "Description" },
    { id: "comments", label: "Comments", ...(comments ? { count: comments } : {}) },
    ...(hasSubtasks ? [{ id: "subtasks" as const, label: "Subtasks" }] : []),
    ...(hasHandoff ? [{ id: "handoff" as const, label: "Handoff" }] : []),
    ...(hasQa ? [{ id: "qa" as const, label: "QA" }] : []),
    { id: "activity", label: "Activity" },
  ];
});

const pickTab = (id?: string): void => {
  const hit = tabs.value.find((one) => one.id === id);
  if (hit) ticket.tab = hit.id;
};

const signs = computed(() => {
  const held = meta.value;
  if (!held) return undefined;
  const { state, review } = held.task;
  if (state === "finished") return { title: "Sign off?", action: "Sign off", note: "Moves it to Done" };
  return state === "review" && review === "you"
    ? { title: "Sign off?", action: "Sign off", note: "Moves it on" }
    : undefined;
});

// Sign off fails on its own card, which stays on the ticket until the next press.
const signFailure = ref<string>();

const signOff = async (): Promise<void> => {
  const held = meta.value;
  if (!held) return;
  signFailure.value = undefined;
  signFailure.value =
    held.task.state === "finished"
      ? await ticket.move({ slug: held.slug, state: "archived" })
      : await ticket.judge({ slug: held.slug, verdict: "pass" });
};

const lead = computed(() => {
  const key = conversation.value;
  const session = key ? sc.sessions.value.find((one) => one.key === key) : undefined;
  return session
    ? faceOf({
        name: session.agent?.name ?? nameOf(session),
        role: session.seat?.role,
        state: "working",
      })
    : undefined;
});

const done = async (): Promise<void> => {
  if (!editor.value || (await editor.value.finish())) isEditing.value = false;
};

// ProseMirror prevents every Esc typed in it, so Done takes Esc on the base layer, under any open menu's dismiss.
useShortcuts({ Escape: () => void done() }, { when: isWriting });

watch(
  () => ticket.slug,
  () => (isEditing.value = false),
);

void task.loadProjects();
</script>

<template>
  <section class="ticket" data-region="ticket" :data-full="isFull" :data-beside="!!ticket.beside">
    <template v-if="meta">
      <TicketList v-if="isFull" class="ink-pane" :meta="meta" />
      <div class="main" :class="{ 'ink-pane': isFull }">
        <TicketHead :is-full="isFull" :is-refining="boardAssistant.isLive" :meta="meta" @full="isFull = !isFull" />
        <div class="body">
          <StatusLine v-if="boardAssistant.isLive && lead" :agent="lead" time="now">
            {{ lead.name }} is refining it
          </StatusLine>
          <AskCard
            v-if="signs"
            :action="signs.action"
            dismiss="Send back"
            :error="signFailure"
            kbd="↵"
            kicker="Needs you"
            :reason="meta.description"
            :state="signFailure ? 'failed' : 'asked'"
            :title="signs.title"
            @action="signOff"
            @dismiss="isFull = true"
          />
          <div class="tabs">
            <Tabs label="Ticket" :model-value="ticket.tab" :tabs="tabs" @update:model-value="pickTab" />
            <span class="grow" />
            <Button v-if="isWriting" aria-pressed="true" kbd="esc" size="sm" variant="secondary" @click="done">
              Done
            </Button>
            <Button v-else-if="canEdit" size="sm" variant="ghost" @click="isEditing = true">Edit</Button>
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
            <TicketTabQa v-else-if="ticket.tab === 'qa'" :slug="meta.slug" />
            <TicketTabActivity v-else />
          </div>
        </div>
        <TicketChat v-if="!isFull && !isReview && ticket.tab !== 'comments'" class="chat" is-compact :meta="meta" />
      </div>
      <template v-if="isFull">
        <TicketBeside v-if="ticket.beside" class="ink-pane" :conversation="conversation" :slug="ticket.beside" />
        <TicketReview v-else-if="isReview" class="ink-pane" :meta="meta" />
        <TicketChat v-else class="ink-pane" :meta="meta" />
      </template>
    </template>
    <p v-else class="missing">This ticket is not on the board.</p>
  </section>
</template>

<style scoped>
.ticket {
  @apply flex flex-col rounded-xl border border-line bg-surface shadow-float;
}

.ticket[data-full="true"] {
  @apply inset-0 grid w-auto grid-cols-[--spacing(66)_minmax(0,1fr)_--spacing(94)] gap-2 border-0 bg-canvas shadow-none;
}

.ticket[data-full="true"][data-beside="true"] {
  @apply grid-cols-[--spacing(66)_minmax(0,1fr)_minmax(0,1fr)];
}

/* Each column is a pane, and the list and the chat fill with the canvas of their own, so the pane's fill wins here. */
.ticket[data-full="true"] > * {
  @apply overflow-hidden bg-surface;
}

.main {
  @apply flex min-h-0 min-w-0 flex-1 flex-col;
}

.body {
  @apply flex min-h-0 flex-1 flex-col gap-4 px-6 pt-1 pb-4;
}

.tabs {
  @apply -mx-2.5 flex flex-none items-center gap-2;
}

.grow {
  @apply flex-1;
}

.panel {
  @apply -mx-6 flex min-h-0 flex-1 flex-col overflow-y-auto;
}

.chat {
  @apply flex-none;
}

.missing {
  @apply state-line self-center p-6;
}
</style>
