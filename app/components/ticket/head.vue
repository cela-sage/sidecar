<script lang="ts" setup>
import { TicketBoard } from "~/utils/ticket/board";
import type { Tester } from "~~/shared/types/task";
import type { TaskMeta } from "~/utils/tasks";

const { meta, isRefining = false } = defineProps<{ meta: TaskMeta; isRefining?: boolean }>();

interface PopoverHandle {
  close: () => void;
  open: () => void;
}

const ticket = $ticket();
const task = $task();
const todo = useTemplateRef<PopoverHandle>("todo");

const isBacklog = computed(() => meta.task.state === "backlog");
const path = computed(() => TicketBoard.pathOf(meta, isRefining));
const review = computed(() => TicketBoard.reviewOf(meta));
const column = computed(() => TicketBoard.columnOf(meta.task.state)?.title ?? meta.task.state);
const needsPr = computed(() => !!task.projects.find((one) => one.key === meta.task.project)?.needsPr);
const kindTip = computed(() => (meta.task.bug ? "Bug · press to make it a ticket" : "Ticket · press to mark it a bug"));

const pick = (key: string): void => {
  if (key === "todo") return todo.value?.open();
  const label = TicketBoard.LABELS.find((one) => one === key);
  if (label) void ticket.set(meta.slug, { label });
};

const move = async (testing: Tester[]): Promise<void> => {
  todo.value?.close();
  await ticket.move({ slug: meta.slug, state: "todo", testing });
  ticket.toBoard();
};
</script>

<template>
  <header class="head">
    <button
      v-if="isBacklog"
      class="kind plain-button focusable"
      type="button"
      :aria-label="meta.task.bug ? 'Bug' : 'Ticket'"
      :aria-pressed="!!meta.task.bug"
      :data-tip="kindTip"
      @click="ticket.set(meta.slug, { bug: !meta.task.bug })"
    >
      <TicketKind :bug="!!meta.task.bug" size="sm" />
    </button>
    <TicketKind v-else :bug="!!meta.task.bug" size="sm" />
    <h1 class="title typo-heading">{{ meta.title }}</h1>
    <span class="grow" />
    <template v-if="isBacklog">
      <TicketSteps pressable :steps="path" @pick="pick" />
      <UiPopover ref="todo" placement="bottom" width="w-80">
        <template #trigger><span class="anchor" /></template>
        <TicketTesters :needs-pr="needsPr" @cancel="todo?.close()" @move="move" />
      </UiPopover>
    </template>
    <TicketSteps v-else-if="meta.task.state === 'review'" :steps="review" />
    <UiBadge v-else size="xs" tone="neutral">{{ column }}</UiBadge>
  </header>
</template>

<style scoped>
.head {
  @apply flex h-11 flex-none items-center gap-3 border-b border-b-border pr-3 pl-4;
}

.kind {
  @apply -mx-1.5 grid size-7 flex-none place-items-center rounded-lg border-0 bg-transparent hover:bg-sunken;
}

.title {
  @apply m-0 min-w-0 truncate;
}

.grow {
  @apply flex-1;
}

.anchor {
  @apply block size-0;
}
</style>
