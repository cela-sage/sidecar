<script lang="ts" setup>
import { Button, Chip, Icon, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import { TicketBoard } from "~/utils/ticket/board";
import type { BoardColumn, BoardColumnKey, BoardFilter } from "~/utils/ticket/board";
import type { TaskMeta } from "~/utils/tasks";
import type { Tester } from "~~/shared/types/task";

interface PopoverHandle {
  close: () => void;
  open: () => void;
}

const ticket = $ticket();
const task = $task();
const nav = $nav();
const chrome = useChrome();

const title = ref("");
const isBug = ref(false);
const carried = ref<TaskMeta>();
const hot = ref<BoardColumnKey>();
const asking = ref<TaskMeta>();
const todo = useTemplateRef<PopoverHandle[]>("todo");
const newTicket = useTemplateRef<PopoverHandle>("newTicket");
const isNeedsOnly = ref(false);
const isDoneOpen = ref(false);
const filingTeam = ref("");
const DONE_SHOWN = 3;

const project = computed(() => task.projects.find((one) => one.key === ticket.project));
const teams = computed(() => TicketBoard.teamsOf(ticket.tickets));
const domains = computed(() => TicketBoard.domainsOf(ticket.tickets));
const waiting = computed(() => ticket.tickets.filter(TicketBoard.waitsOnYou).length);
const subtitle = computed(() => {
  const { team, domain } = ticket.filter;
  if (team) return `# ${team}`;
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

const doneOf = (column: BoardColumn): TaskMeta[] =>
  isDoneOpen.value ? column.tickets : column.tickets.slice(0, DONE_SHOWN);

useShortcuts({ N: { run: () => newTicket.value?.open(), when: () => !ticket.slug } });

const filter = (next: BoardFilter, close: () => void): void => {
  const { team, domain } = { ...ticket.filter, ...next };
  ticket.filter = { ...(team ? { team } : {}), ...(domain ? { domain } : {}) };
  close();
};

const file = async (close: () => void): Promise<void> => {
  const named = title.value.trim();
  if (!named || !ticket.project) return;
  const bug = isBug.value;
  title.value = "";
  isBug.value = false;
  close();
  const team = filingTeam.value;
  filingTeam.value = "";
  const slug = await ticket.file({ title: named, bug });
  if (!slug) return;
  if (team) await ticket.set(slug, { team });
  if (!ticket.slug) nav.go({ kind: "ticket", slug });
};

const lift = (event: DragEvent, meta: TaskMeta): void => {
  carried.value = meta;
  if (!event.dataTransfer) return;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", meta.slug);
};

const release = (): void => {
  carried.value = undefined;
  hot.value = undefined;
};

const takes = (to: BoardColumnKey): boolean => !!carried.value && !!TicketBoard.dropOf(carried.value, to);

const aim = (event: DragEvent, to: BoardColumnKey): void => {
  if (!takes(to)) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
  hot.value = to;
};

const leave = ({ currentTarget, relatedTarget }: DragEvent, to: BoardColumnKey): void => {
  const isInside =
    currentTarget instanceof Node && relatedTarget instanceof Node && currentTarget.contains(relatedTarget);
  if (!isInside && hot.value === to) hot.value = undefined;
};

const settle = (): void => {
  todo.value?.[0]?.close();
  asking.value = undefined;
};

const toTodo = (testing: Tester[]): void => {
  const meta = asking.value;
  settle();
  if (meta) void ticket.move({ slug: meta.slug, state: "todo", testing });
};

const land = (event: DragEvent, to: BoardColumnKey): void => {
  const meta = carried.value;
  const drop = meta ? TicketBoard.dropOf(meta, to) : undefined;
  release();
  if (!meta || !drop) return;
  event.preventDefault();
  if (drop.refusal) return void chrome.toast(drop.refusal, "destructive");
  if (drop.state !== "todo") return void ticket.move({ slug: meta.slug, state: drop.state });
  asking.value = meta;
  todo.value?.[0]?.open();
};

void task.loadProjects();
</script>

<template>
  <section class="board" data-region="board" :aria-label="`Board of ${project?.name ?? ticket.project}`">
    <header class="bar">
      <div class="heading">
        <h1 class="name">Board</h1>
        <p class="sub">{{ subtitle }}</p>
      </div>
      <Popover placement="bottom" width="w-56">
        <template #trigger>
          <Chip caret label="Team" :value="ticket.filter.team ? `# ${ticket.filter.team}` : 'All'" />
        </template>
        <template #default="{ close }">
          <div class="menu">
            <MenuRow :aria-pressed="!ticket.filter.team" @click="filter({ team: '' }, close)">All</MenuRow>
            <MenuRow
              v-for="one in teams"
              :key="one"
              :aria-pressed="ticket.filter.team === one"
              @click="filter({ team: one }, close)"
            >
              # {{ one }}
            </MenuRow>
          </div>
        </template>
      </Popover>
      <Popover v-if="domains.length > 1" placement="bottom" width="w-56">
        <template #trigger>
          <Chip caret label="Domain" :value="ticket.filter.domain ? deslug(ticket.filter.domain) : 'All'" />
        </template>
        <template #default="{ close }">
          <div class="menu">
            <MenuRow :aria-pressed="!ticket.filter.domain" @click="filter({ domain: '' }, close)">All</MenuRow>
            <MenuRow
              v-for="one in domains"
              :key="one"
              :aria-pressed="ticket.filter.domain === one"
              @click="filter({ domain: one }, close)"
            >
              {{ deslug(one) }}
            </MenuRow>
          </div>
        </template>
      </Popover>
      <Chip
        v-if="waiting || isNeedsOnly"
        label="Needs you"
        :pressed="isNeedsOnly"
        :value="waiting"
        @click="isNeedsOnly = !isNeedsOnly"
      />
      <Popover ref="newTicket" placement="bottom" width="w-115">
        <template #trigger="{ open }">
          <Button :aria-expanded="open" kbd="N" variant="secondary">New ticket</Button>
        </template>
        <template #default="{ close }">
          <form class="new" @keydown.esc.prevent="close" @submit.prevent="file(close)">
            <span class="new-kicker">New ticket</span>
            <input v-model="title" class="new-title" aria-label="Title" placeholder="Name the ticket" />
            <div class="new-row">
              <Tooltip label="A bug skips refinement and goes to its team's Todo">
                <button class="bug plain-button focusable" :aria-pressed="isBug" type="button" @click="isBug = !isBug">
                  <Icon name="bug" />Bug
                </button>
              </Tooltip>
              <Popover placement="bottom" width="w-56">
                <template #trigger>
                  <Chip caret label="In" :value="filingTeam ? `# ${filingTeam}` : 'Any team'" />
                </template>
                <template #default="{ close: done }">
                  <div class="menu">
                    <MenuRow :aria-pressed="!filingTeam" @click="((filingTeam = ''), done())">Any team</MenuRow>
                    <MenuRow
                      v-for="one in teams"
                      :key="one"
                      :aria-pressed="filingTeam === one"
                      @click="((filingTeam = one), done())"
                    >
                      # {{ one }}
                    </MenuRow>
                  </div>
                </template>
              </Popover>
              <span class="grow" />
              <Button kbd="esc" variant="ghost" @click="close">Cancel</Button>
              <Button :disabled="!title.trim()" kbd="↵" type="submit" variant="primary">File it</Button>
            </div>
            <p class="new-note">
              The ticket opens as soon as you file it. Its lead refines the title, writes the description, then routes
              it.
            </p>
          </form>
        </template>
      </Popover>
    </header>
    <div class="columns" :data-carrying="!!carried">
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
        </h2>
        <Popover v-if="column.key === 'todo'" ref="todo" placement="bottom" width="w-80">
          <template #trigger><span class="anchor" /></template>
          <TicketTesters :needs-pr="!!project?.needsPr" @cancel="settle" @move="toTodo" />
        </Popover>
        <div v-if="column.key === 'finished'" class="done">
          <button
            v-for="meta in doneOf(column)"
            :key="meta.slug"
            class="done-row plain-button focusable"
            type="button"
            @click="nav.go({ kind: 'ticket', slug: meta.slug })"
          >
            <Icon class="done-check" name="check" :size="14" /><span class="done-title">{{ meta.title }}</span>
          </button>
          <button
            v-if="column.tickets.length > DONE_SHOWN"
            class="done-row done-more plain-button focusable"
            type="button"
            @click="isDoneOpen = !isDoneOpen"
          >
            {{ isDoneOpen ? "Show fewer" : `${column.tickets.length - DONE_SHOWN} more` }}
          </button>
        </div>
        <div v-else class="cards scrollbar-none">
          <TicketBoardCard
            v-for="meta in column.tickets"
            :key="meta.slug"
            :data-ghost="carried?.slug === meta.slug"
            draggable="true"
            :meta="meta"
            @dragend="release"
            @dragstart="lift($event, meta)"
            @open="nav.go({ kind: 'ticket', slug: meta.slug })"
          />
        </div>
      </section>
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
  @apply m-0 ink-text-subheading tracking-tight;
}

.sub {
  @apply m-0 ink-text-caption text-ink-secondary;
}

.menu {
  @apply flex flex-col p-1;
}

.columns {
  @apply flex min-h-0 flex-1 items-start gap-3 overflow-x-auto overflow-y-hidden px-5 pt-3 pb-6;
}

.column {
  @apply flex max-h-full min-h-0 min-w-55 flex-1 basis-0 flex-col gap-2 rounded-lg outline-1 -outline-offset-1 outline-transparent transition-[background-color,outline-color,opacity] duration-instant ease-out;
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

.done {
  @apply flex flex-col;
}

.done-row {
  @apply flex items-start gap-2 rounded-md border-0 bg-transparent px-2 py-1.5 text-left ink-text-small text-ink-secondary hover:bg-surface-raised hover:text-ink;
}

.done-check {
  @apply mt-0.5 flex-none text-ink-tertiary;
}

.done-title {
  @apply min-w-0 flex-1;
}

.done-more {
  @apply pl-7.5 text-ink-tertiary;
}

.new {
  @apply flex flex-col gap-2.5 p-4;
}

.new-kicker {
  @apply ink-text-caption text-ink-secondary;
}

.new-title {
  @apply box-border min-h-11 w-full rounded-lg border-0 bg-surface px-3.5 ink-text-body-lg text-ink outline-none placeholder:text-ink-tertiary focus-visible:ring-1 focus-visible:ring-line-strong;
}

.new-row {
  @apply mt-0.5 flex items-center gap-2;
}

.bug {
  @apply inline-flex h-7 flex-none items-center gap-1.5 rounded-full border-0 bg-surface pr-2.5 pl-2 ink-text-small text-ink-secondary hover:text-ink;
}

.bug[aria-pressed="true"] {
  @apply bg-line-strong text-ink;
}

.bug[aria-pressed="true"] :deep(.ink-icon) {
  @apply text-danger;
}

.grow {
  @apply flex-1;
}

.new-note {
  @apply m-0 ink-text-caption text-ink-secondary;
}

.open {
  @apply absolute inset-y-0 right-0 z-2 w-150 max-w-full;
}
</style>
