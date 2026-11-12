<script lang="ts" setup>
import { TicketBoard } from "~/utils/ticket/board";
import { Tester } from "~~/shared/types/task";
import type { TaskMeta } from "~/utils/tasks";

const { meta, isRefining = false } = defineProps<{ meta: TaskMeta; isRefining?: boolean }>();

interface PopoverHandle {
  close: () => void;
  open: () => void;
}

const TESTER_SAYS: Record<Tester, { name: string; says: string }> = {
  qa: { name: "QA", says: "Tests it against the spec" },
  you: { name: "You", says: "You read the handoff before it closes" },
  pr: { name: "PR Approval", says: "" },
};

const ticket = $ticket();
const task = $task();
const todo = useTemplateRef<PopoverHandle>("todo");
const picked = ref<Tester[]>(["qa", "you"]);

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

const toggle = (tester: Tester): void => {
  picked.value = Tester.filter((one) => (one === tester ? !picked.value.includes(one) : picked.value.includes(one)));
};

const move = async (): Promise<void> => {
  todo.value?.close();
  const testing = picked.value.filter((one) => one !== "pr" || needsPr.value);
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
        <form class="testers" @submit.prevent="move">
          <span class="typo-body font-semibold">Who tests it?</span>
          <label v-for="one in Tester" :key="one" class="tester" :data-off="one === 'pr' && !needsPr">
            <input
              class="box"
              type="checkbox"
              :checked="picked.includes(one) && (one !== 'pr' || needsPr)"
              :disabled="one === 'pr' && !needsPr"
              @change="toggle(one)"
            />
            <span class="says">
              <span class="typo-body font-medium">{{ TESTER_SAYS[one].name }}</span>
              <span v-if="TESTER_SAYS[one].says" class="typo-caption">{{ TESTER_SAYS[one].says }}</span>
            </span>
          </label>
          <span class="row">
            <UiButton size="sm" variant="ghost" @click="todo?.close()">Cancel</UiButton>
            <UiButton size="sm" type="submit" variant="secondary">Move to todo</UiButton>
          </span>
        </form>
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

.testers {
  @apply flex flex-col gap-1 p-3;
}

.tester {
  @apply flex cursor-pointer items-start gap-3 rounded-lg px-1 py-2 hover:bg-sunken;
}

.tester[data-off="true"] {
  @apply cursor-default text-subtle hover:bg-transparent;
}

.box {
  @apply mt-0.5 size-4 flex-none accent-secondary;
}

.says {
  @apply flex min-w-0 flex-col text-muted;
}

.says > :first-child {
  @apply text-fg;
}

.tester[data-off="true"] .says > :first-child {
  @apply text-subtle;
}

.row {
  @apply flex justify-end gap-2 pt-2;
}
</style>
