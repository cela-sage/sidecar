<script lang="ts" setup>
import { Badge, IconButton, Tooltip } from "@cela/design";
import { TicketBoard } from "~/utils/ticket/board";
import type { TaskMeta } from "~/utils/workstream/look";

const { meta } = defineProps<{ meta: TaskMeta }>();

const ticket = $ticket();
const nav = $nav();
const sc = useSidecar();

const column = computed(() => ticket.columns.find((one) => one.tickets.some((row) => row.slug === meta.slug)));
</script>

<template>
  <aside class="list" :aria-label="`Tickets in ${column?.title ?? 'this column'}`">
    <header class="top">
      <Tooltip label="Back to the board">
        <IconButton icon="arrowLeft" label="Back to the board" size="sm" @click="ticket.toBoard()" />
      </Tooltip>
      <h2 class="ink-text-body-strong">{{ column?.title }}</h2>
      <span class="mono-meta">{{ column?.tickets.length }}</span>
    </header>
    <nav class="rows scrollbar-none">
      <button
        v-for="row in column?.tickets ?? []"
        :key="row.slug"
        class="row plain-button focusable"
        type="button"
        :data-front="row.slug === meta.slug"
        :data-needs="TicketBoard.waitsOnYou(row)"
        @click="nav.go({ kind: 'ticket', slug: row.slug })"
      >
        <span class="line">
          <TicketKind :bug="!!row.task.bug" />
          <span v-if="row.task.team" class="team">{{ Tasks.saidOf(sc.catalogue.value, row.task.team) }}</span>
          <span class="grow" />
          <TicketPriority v-if="row.task.priority" :level="row.task.priority" />
        </span>
        <span class="name ink-text-body">{{ row.title }}</span>
        <Badge v-if="row.task.state === 'backlog'" class="label">
          {{ TicketBoard.labelOf(row).name }}
        </Badge>
        <TicketSteps v-else-if="row.task.state === 'review'" :steps="TicketBoard.reviewOf(row)" />
      </button>
    </nav>
  </aside>
</template>

<style scoped>
.list {
  @apply flex min-h-0 min-w-0 flex-col border-r border-r-line bg-canvas;
}

.top {
  @apply flex h-11 flex-none items-center gap-2 border-b border-b-line px-2 text-ink-secondary;
}

.top h2 {
  @apply m-0 text-ink;
}

.rows {
  @apply flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-2;
}

.row {
  @apply flex min-w-0 flex-none flex-col items-start gap-1.5 rounded-lg border-0 bg-transparent px-3 py-2.5 text-left hover:bg-surface-raised hover:[--ink-fill:var(--surface)];
}

.row[data-needs="true"] {
  @apply bg-surface-raised;
}

.row[data-front="true"] {
  @apply bg-surface-raised;
}

.row[data-front="true"][data-needs="true"] {
  @apply bg-surface-raised ring-1 ring-danger ring-inset;
}

.line {
  @apply flex w-full min-w-0 items-center gap-1.5;
}

.team {
  @apply min-w-0 truncate text-ink-tertiary;
}

.grow {
  @apply flex-1;
}

.name {
  @apply line-clamp-2 font-medium text-ink;
}

.label {
  @apply flex-none;
}
</style>
