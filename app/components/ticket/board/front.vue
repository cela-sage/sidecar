<script lang="ts" setup>
import { Button, Chip, ErrorLine, Select, type SelectGroup, type SelectOption, useScrollEdge } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import { TicketBoard } from "~/utils/ticket/board";
import type { BoardColumn, BoardFilter } from "~/utils/ticket/board";
import type { TaskMeta } from "~/utils/tasks";

interface PopoverHandle {
  close: () => void;
  open: () => void;
}

const sc = useSidecar();
const ticket = $ticket();
const task = $task();
const nav = $nav();

const todo = useTemplateRef<PopoverHandle[]>("todo");
const { carried, failure, hot, land, leave, lift, release, settle, takes, aim, toTodo } = useTicketDrop({
  ask: () => todo.value?.[0]?.open(),
  close: () => todo.value?.[0]?.close(),
});
const filing = useTemplateRef<{ open: () => void }>("filing");
const isNeedsOnly = ref(false);
const isDoneOpen = ref(false);
const host = useTemplateRef<HTMLElement>("host");

const project = computed(() => task.projects.find((one) => one.key === ticket.project));
const teamGroups = computed(() => Tasks.teamGroupsOf(sc.catalogue.value, { project: ticket.project }));
const domains = computed(() => TicketBoard.domainsOf(ticket.tickets));
const waiting = computed(() => ticket.tickets.filter(TicketBoard.waitsOnYou).length);
const subtitle = computed(() => {
  const { team, domain } = ticket.filter;
  if (team) return Tasks.titleOf(sc.catalogue.value, team);
  return domain ? deslug(domain) : `All of ${project.value?.name ?? ticket.project}`;
});

const columns = computed((): BoardColumn[] => {
  const blocked = ticket.columns.find((one) => one.key === "blocked")?.tickets ?? [];
  const shown = (one: TaskMeta): boolean => !isNeedsOnly.value || TicketBoard.waitsOnYou(one);
  return ticket.columns
    .filter((one) => one.key !== "blocked")
    .map((one) => ({
      ...one,
      tickets: (one.key === "running" ? [...one.tickets, ...blocked] : one.tickets).filter(shown),
    }));
});

const fit = useColumnFit({ host, columns });
const edge = useScrollEdge(host, "x");

const DONE_SHOWN = 3;
const cardsOf = ({ key, tickets }: BoardColumn): TaskMeta[] =>
  key === "finished" && !isDoneOpen.value ? tickets.slice(0, DONE_SHOWN) : tickets;

useShortcuts({ N: { run: () => filing.value?.open(), when: () => !ticket.slug } });

const refilter = (next: BoardFilter): void => {
  const { team, domain } = { ...ticket.filter, ...next };
  ticket.filter = { ...(team ? { team } : {}), ...(domain ? { domain } : {}) };
};

const team = computed({ get: () => ticket.filter.team ?? "", set: (one: string) => refilter({ team: one }) });
const domain = computed({ get: () => ticket.filter.domain ?? "", set: (one: string) => refilter({ domain: one }) });
const teamOptions = computed((): (SelectGroup | SelectOption)[] => [
  { label: "All teams", value: "" },
  ...teamGroups.value.map(({ domain, teams }) => ({
    label: domain,
    options: teams.map(({ slug }) => ({ label: Tasks.nameOf(sc.catalogue.value, slug).name, value: slug })),
  })),
]);
const domainOptions = computed((): SelectOption[] => [
  { label: "All domains", value: "" },
  ...domains.value.map((one) => ({ label: deslug(one), value: one })),
]);

void task.loadProjects();
</script>

<template>
  <section class="board" data-region="board" :aria-label="`Board of ${project?.name ?? ticket.project}`">
    <header class="bar">
      <div class="heading">
        <h1 class="name">Board</h1>
        <p class="sub">{{ subtitle }}</p>
      </div>
      <Select v-model="team" aria-label="Team" class="filter" :options="teamOptions" size="sm" />
      <Select
        v-if="domains.length > 1"
        v-model="domain"
        aria-label="Domain"
        class="filter"
        :options="domainOptions"
        size="sm"
      />
      <Chip
        v-if="waiting || isNeedsOnly"
        label="Needs you"
        :pressed="isNeedsOnly"
        :value="waiting"
        @click="isNeedsOnly = !isNeedsOnly"
      />
      <TicketBoardFiling ref="filing" :groups="teamGroups" />
    </header>
    <div class="ink-scroll-edge-x edge" :data-edge-end="edge.end.value" :data-edge-start="edge.start.value">
      <div
        ref="host"
        class="columns"
        :data-carrying="!!carried"
        :style="{
          '--column': `${fit.width.value}px`,
          width: fit.span.value ? `${fit.span.value}px` : undefined,
        }"
      >
        <section
          v-for="column in columns"
          :key="column.key"
          class="column"
          :aria-label="column.title"
          :data-hot="hot === column.key"
          :data-takes="takes(column.key)"
          @dragleave="leave($event, column.key)"
          @dragover="aim($event, column.key)"
          @drop="land($event, column.key)"
        >
          <h2 class="column-head">
            {{ column.title }}<span class="column-count">{{ column.tickets.length }}</span>
            <Popover v-if="column.key === 'todo'" ref="todo" placement="bottom" width="w-80">
              <template #trigger><span class="anchor" /></template>
              <TicketTesters :needs-pr="!!project?.needsPr" @cancel="settle" @move="toTodo" />
            </Popover>
          </h2>
          <ErrorLine v-if="failure?.column === column.key" :text="failure.text" />
          <div class="cards scrollbar-none">
            <TicketBoardCard
              v-for="meta in cardsOf(column)"
              :key="meta.slug"
              :data-ghost="carried?.slug === meta.slug"
              draggable="true"
              :meta="meta"
              @dragend="release"
              @dragstart="lift($event, meta)"
              @open="nav.go({ kind: 'ticket', slug: meta.slug })"
            />
            <Button
              v-if="column.key === 'finished' && column.tickets.length > DONE_SHOWN"
              class="more"
              size="sm"
              variant="ghost"
              @click="isDoneOpen = !isDoneOpen"
            >
              {{ isDoneOpen ? "Show fewer" : `${column.tickets.length - DONE_SHOWN} more` }}
            </Button>
          </div>
        </section>
      </div>
    </div>
    <TicketFront v-if="ticket.slug" class="open" />
  </section>
</template>

<style scoped>
.board {
  @apply absolute inset-0 flex flex-col rounded-xl bg-surface;
}

.bar {
  @apply flex h-15 flex-none items-center gap-2 pr-4 pl-6;
}

.heading {
  @apply min-w-0 flex-1;
}

.name {
  @apply m-0 ink-text-subheading;
}

.sub {
  @apply m-0 ink-text-caption text-ink-secondary;
}

.filter {
  @apply w-auto flex-none;
}

/* The hairline on the side with more says columns are past the edge, which the board alone does not show. */
.edge {
  @apply mx-5 flex min-h-0 flex-1 flex-col;
}

.columns {
  @apply flex min-h-0 flex-1 snap-x snap-mandatory items-start gap-3 overflow-x-auto overflow-y-hidden pt-3 pb-6;
}

.column {
  @apply flex max-h-full min-h-0 flex-none snap-start flex-col gap-2 rounded-lg outline-1 -outline-offset-1 outline-transparent transition-[background-color,outline-color,opacity] duration-instant ease-out;
  width: var(--column);
}

.columns[data-carrying="true"] .column[data-takes="false"] {
  @apply opacity-50;
}

.column[data-takes="true"] {
  @apply outline-line-strong outline-dashed;
}

.column[data-hot="true"] {
  @apply bg-surface-raised outline-ink;
}

.anchor {
  @apply block size-0;
}

.column-head {
  @apply m-0 mb-1 flex items-baseline gap-2 px-1 ink-text-body-strong;
}

.column-count {
  @apply font-normal text-ink-tertiary;
}

.cards {
  @apply flex min-h-0 flex-col gap-2 overflow-y-auto;
}

.more {
  @apply flex-none self-start;
}

.open {
  @apply absolute inset-y-0 right-0 z-2 w-150 max-w-full;
}
</style>
