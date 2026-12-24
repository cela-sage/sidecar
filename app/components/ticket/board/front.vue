<script lang="ts" setup>
import { Button, Chip, ErrorLine, Icon, IconButton, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import type { BoardColumn } from "~/utils/ticket/board";

const DONE_SHOWN = 8;

const sc = useSidecar();
const ticket = $ticket();
const nav = $nav();
const { aim, carried, failure, hot, land, leave, lift, release, takes } = useTicketDrop();

const isWriting = ref(false);
/** The words of a ticket that was not filed, which come back to try again. */
const unfiled = ref("");
const isDoneOpen = ref(false);

const place = computed(() => {
  const { domain, team } = ticket.filter;
  if (team) return `# ${Tasks.nameOf(sc.catalogue.value, team).name}`;
  return domain && deslug(domain);
});

const shownOf = ({ key, tickets }: BoardColumn): BoardColumn["tickets"] =>
  key === "done" && !isDoneOpen.value ? tickets.slice(0, DONE_SHOWN) : tickets;

const start = (): void => {
  isWriting.value = true;
};

const file = async (title: string): Promise<void> => {
  isWriting.value = false;
  unfiled.value = "";
  failure.value = undefined;
  const text = title ? await ticket.file(title) : undefined;
  if (!text) return;
  failure.value = { column: "next", text };
  unfiled.value = title;
  start();
};

useShortcuts({ N: { run: start, when: () => !ticket.slug } });
</script>

<template>
  <section class="board" aria-label="Board" data-region="board">
    <div class="whole ink-pane" :inert="!!ticket.slug">
      <header class="head window-head">
        <Icon name="board" :size="20" />
        <h1 class="name">Board</h1>
        <Tooltip v-if="place" label="Show every ticket">
          <Chip icon="x" :value="place" @click="ticket.filter = {}" />
        </Tooltip>
      </header>
      <div class="columns" :data-carrying="!!carried">
        <section
          v-for="column in ticket.columns"
          :key="column.key"
          class="column"
          :aria-label="column.title"
          :data-hot="hot === column.key"
          :data-takes="takes(column.key)"
          @dragleave="leave($event, column.key)"
          @dragover="aim($event, column.key)"
          @drop="land($event, column.key)"
        >
          <h2 class="title" :data-you="column.key === 'you'">
            {{ column.title }}
            <Tooltip v-if="column.key === 'next'" kbd="N" label="New ticket">
              <IconButton icon="plus" label="New ticket" @click="start" />
            </Tooltip>
          </h2>
          <ErrorLine v-if="failure?.column === column.key" :text="failure.text" />
          <TicketBoardNew v-if="isWriting && column.key === 'next'" :given="unfiled" @close="file" />
          <template v-for="meta in shownOf(column)" :key="meta.slug">
            <p v-if="ticket.leaving === meta.slug" class="gone">
              Deleted<Button size="sm" variant="ghost" @click="ticket.keep">Undo</Button>
            </p>
            <TicketBoardCard
              v-else
              :data-ghost="carried?.slug === meta.slug"
              draggable="true"
              :meta="meta"
              @dragend="release"
              @dragstart="lift($event, meta)"
              @open="nav.go({ kind: 'ticket', slug: meta.slug })"
            />
          </template>
          <Button
            v-if="column.key === 'done' && column.tickets.length > DONE_SHOWN"
            class="more"
            size="sm"
            variant="ghost"
            @click="isDoneOpen = !isDoneOpen"
          >
            {{ isDoneOpen ? "Show fewer" : `${column.tickets.length - DONE_SHOWN} more` }}
          </Button>
        </section>
      </div>
      <ConversationPrompt v-if="!ticket.slug" is-quiet />
    </div>
    <Transition name="sheet">
      <TicketFront v-if="ticket.meta" :key="ticket.meta.slug" :meta="ticket.meta" />
    </Transition>
  </section>
</template>

<style scoped>
.board {
  @apply absolute inset-0;
}

.whole {
  @apply absolute inset-0 flex flex-col;
}

.head {
  @apply flex h-16 flex-none items-center gap-3 border-b border-b-line pr-3 pl-4;
}

.name {
  @apply m-0 ink-text-subheading font-medium;
}

.columns {
  @apply grid min-h-0 flex-1 scrollbar-none grid-cols-[repeat(auto-fit,minmax(--spacing(50),1fr))] content-start gap-x-3.5 gap-y-6 overflow-y-auto p-5;
}

.column {
  @apply flex min-w-0 flex-col gap-2 rounded-lg transition-opacity duration-quick ease-out;
}

.columns[data-carrying="true"] .column[data-takes="false"] {
  @apply opacity-50;
}

.column[data-hot="true"] {
  @apply outline-1 outline-offset-4 outline-line-strong outline-dashed;
}

.title {
  @apply m-0 flex h-9 items-center justify-between px-0.5 pb-1 ink-text-body-lg font-medium text-ink-tertiary;
}

.title[data-you="true"] {
  @apply text-ink;
}

.gone {
  @apply m-0 flex items-center justify-between rounded-lg py-1.5 pr-1.5 pl-3 ink-text-body text-ink-tertiary ring-1 ring-line ring-inset;
}

.more {
  @apply self-start;
}

.sheet-enter-active,
.sheet-leave-active {
  transition:
    opacity var(--duration-base) var(--ease-out),
    transform var(--duration-base) var(--ease-out);
}

.sheet-enter-from,
.sheet-leave-to {
  @apply scale-98 opacity-0;
}

@media (prefers-reduced-motion: reduce) {
  .sheet-enter-active,
  .sheet-leave-active {
    @apply transition-none;
  }
}
</style>
