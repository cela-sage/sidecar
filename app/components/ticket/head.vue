<script lang="ts" setup>
import { Check } from "@lucide/vue";
import { useTimeoutFn } from "@vueuse/core";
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
const copy = useCopy();
const isCopied = ref(false);
const forgetting = useTimeoutFn(
  () => {
    isCopied.value = false;
  },
  1500,
  { immediate: false },
);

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

const copySlug = async (): Promise<void> => {
  await copy(meta.slug, `Copied ${meta.slug}`);
  isCopied.value = true;
  forgetting.start();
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
    <h1 class="title ink-text-subheading">{{ meta.title }}</h1>
    <button
      class="slug plain-button focusable"
      type="button"
      :aria-label="`Copy the ticket's id, ${meta.slug}`"
      data-tip="Copy the ticket's id"
      @click="copySlug"
    >
      {{ meta.slug }}
      <UiIcon v-if="isCopied" class="done" :icon="Check" size="xs" />
    </button>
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
  @apply flex h-11 flex-none items-center gap-3 border-b border-b-line pr-3 pl-4;
}

.kind {
  @apply -mx-1.5 grid size-7 flex-none place-items-center rounded-lg border-0 bg-transparent hover:bg-surface-raised;
}

.title {
  @apply m-0 min-w-0 truncate;
}

.slug {
  @apply inline-flex h-5.5 flex-none items-center gap-1.5 rounded-full border border-line bg-surface px-1.75 ink-text-meta font-mono text-ink-secondary hover:border-line-strong hover:text-ink;
}

.done {
  @apply text-success;
}

.grow {
  @apply flex-1;
}

.anchor {
  @apply block size-0;
}
</style>
