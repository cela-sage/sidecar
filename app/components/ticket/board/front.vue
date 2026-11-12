<script lang="ts" setup>
import { TicketBoard } from "~/utils/ticket/board";
import { ChevronDown, Plus } from "@lucide/vue";
import type { BoardColumnKey, BoardFilter } from "~/utils/ticket/board";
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

const project = computed(() => task.projects.find((one) => one.key === ticket.project));
const teams = computed(() => TicketBoard.teamsOf(ticket.tickets));
const domains = computed(() => TicketBoard.domainsOf(ticket.tickets));
const count = computed(() => ticket.columns.flatMap((one) => one.tickets).length);

const filter = (next: BoardFilter, close: () => void): void => {
  const { team, domain } = { ...ticket.filter, ...next };
  ticket.filter = { ...(team ? { team } : {}), ...(domain ? { domain } : {}) };
  close();
};

const file = async (close: () => void): Promise<void> => {
  const named = title.value.trim();
  if (!named || !ticket.project) return;
  const filed = await $fetch<{ slug: string }>("/api/tasks", {
    method: "POST",
    body: { title: named, project: ticket.project, ...(isBug.value ? { bug: true } : {}) },
  }).catch((error: unknown) => chrome.toast(failReason(error) ?? "The ticket was not filed", "destructive"));
  title.value = "";
  isBug.value = false;
  close();
  await task.readTasks();
  if (filed) nav.go({ kind: "ticket", slug: filed.slug });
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
  if (drop.state === "backlog") return void ticket.move({ slug: meta.slug, state: "backlog" });
  asking.value = meta;
  todo.value?.[0]?.open();
};

void task.loadProjects();
</script>

<template>
  <section class="board" data-region="board" :aria-label="`Board of ${project?.name ?? ticket.project}`">
    <header class="bar">
      <h1 class="name typo-heading-md">Board</h1>
      <UiPopover placement="bottom" width="w-56">
        <template #trigger>
          <button class="chip plain-button focusable" type="button" data-tip="Shows the tickets of one team">
            <span class="typo-caption">Team</span>
            <strong class="typo-caption-strong">{{ ticket.filter.team ? `#${ticket.filter.team}` : "All" }}</strong>
            <UiIcon :icon="ChevronDown" size="xs" />
          </button>
        </template>
        <template #default="{ close }">
          <UiMenuItem :aria-pressed="!ticket.filter.team" @click="filter({ team: '' }, close)">All</UiMenuItem>
          <UiMenuItem
            v-for="one in teams"
            :key="one"
            :aria-pressed="ticket.filter.team === one"
            @click="filter({ team: one }, close)"
          >
            #{{ one }}
          </UiMenuItem>
        </template>
      </UiPopover>
      <UiPopover placement="bottom" width="w-56">
        <template #trigger>
          <button class="chip plain-button focusable" type="button" data-tip="Shows the tickets of one domain">
            <span class="typo-caption">Domain</span>
            <strong class="typo-caption-strong">{{ ticket.filter.domain ?? "All" }}</strong>
            <UiIcon :icon="ChevronDown" size="xs" />
          </button>
        </template>
        <template #default="{ close }">
          <UiMenuItem :aria-pressed="!ticket.filter.domain" @click="filter({ domain: '' }, close)">All</UiMenuItem>
          <UiMenuItem
            v-for="one in domains"
            :key="one"
            :aria-pressed="ticket.filter.domain === one"
            @click="filter({ domain: one }, close)"
          >
            {{ one }}
          </UiMenuItem>
        </template>
      </UiPopover>
      <span class="grow" />
      <span class="count typo-mono-micro">{{ count }} tickets</span>
      <UiPopover placement="bottom" width="w-80">
        <template #trigger>
          <UiButton
            data-tip="A new ticket starts in the backlog, as a draft"
            :icon="Plus"
            size="xs"
            variant="secondary"
          >
            New ticket
          </UiButton>
        </template>
        <template #default="{ close }">
          <form class="new" @submit.prevent="file(close)">
            <UiTextInput v-model="title" placeholder="Name the ticket" />
            <div class="new-row">
              <UiChip data-tip="A bug needs no refinement" :selected="isBug" size="xs" @click="isBug = !isBug">
                <TicketKind :bug="isBug" />{{ isBug ? "Bug" : "Ticket" }}
              </UiChip>
              <span class="grow" />
              <UiButton :disabled="!title.trim()" size="xs" type="submit" variant="secondary">File it</UiButton>
            </div>
          </form>
        </template>
      </UiPopover>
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
        <header class="column-head">
          <h2 class="typo-caption-strong">{{ column.title }}</h2>
          <span class="typo-mono-micro">{{ column.tickets.length }}</span>
          <UiPopover v-if="column.key === 'todo'" ref="todo" placement="bottom" width="w-80">
            <template #trigger><span class="anchor" /></template>
            <TicketTesters :needs-pr="!!project?.needsPr" @cancel="settle" @move="toTodo" />
          </UiPopover>
        </header>
        <div class="cards scrollbar-none">
          <TicketBoardCard
            v-for="meta in column.tickets"
            :key="meta.slug"
            :data-ghost="carried?.slug === meta.slug"
            :draggable="TicketBoard.isMovable(meta)"
            :meta="meta"
            @dragend="release"
            @dragstart="lift($event, meta)"
            @open="nav.go({ kind: 'ticket', slug: meta.slug })"
            @sign="ticket.move({ slug: meta.slug, state: 'archived' })"
          />
        </div>
      </section>
    </div>
  </section>
</template>

<style scoped>
.board {
  @apply absolute inset-0 flex flex-col gap-2;
}

.bar {
  @apply flex h-9 flex-none items-center gap-2 pl-2;
}

.name {
  @apply m-0 mr-2;
}

.chip {
  @apply inline-flex h-7 flex-none items-center gap-1.5 rounded-lg border-0 bg-transparent px-2 text-muted transition-colors duration-(--duration-press) ease-out hover:bg-sunken;
}

.chip strong {
  @apply text-fg;
}

.grow {
  @apply flex-1;
}

.count {
  @apply text-subtle;
}

.columns {
  @apply flex min-h-0 flex-1 gap-2 overflow-x-auto overflow-y-hidden;
}

.column {
  @apply flex min-h-0 w-70 flex-none flex-col gap-2 rounded-xl outline-1 -outline-offset-1 outline-transparent transition-[background-color,outline-color,opacity] duration-(--duration-press) ease-out;
}

.columns[data-carrying="true"] .column[data-takes="false"] {
  @apply opacity-50;
}

.column[data-takes="true"] {
  @apply outline-border-strong outline-dashed;
}

.column[data-hot="true"] {
  @apply bg-fg/5 outline-fg;
}

.anchor {
  @apply block size-0;
}

.column-head {
  @apply flex h-6 flex-none items-center gap-2 px-2 text-muted;
}

.column-head h2 {
  @apply text-fg;
}

.cards {
  @apply flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-2;
}

.new {
  @apply flex flex-col gap-2 p-2;
}

.new-row {
  @apply flex items-center gap-2;
}
</style>
