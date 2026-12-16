<script lang="ts" setup>
import { AgentAvatar, Badge, ErrorLine, IconButton, Tag, Tooltip } from "@cela/design";
import { TicketBoard } from "~/utils/ticket/board";
import type { Tester } from "~~/shared/types/task";
import type { TaskMeta } from "~/utils/tasks";

const {
  meta,
  isFull = false,
  isRefining = false,
} = defineProps<{ meta: TaskMeta; isFull?: boolean; isRefining?: boolean }>();
const emit = defineEmits<{ full: [] }>();

interface PopoverHandle {
  close: () => void;
  open: () => void;
}

const ticket = $ticket();
const channel = $channel();
const task = $task();
const todo = useTemplateRef<PopoverHandle>("todo");
const sc = useSidecar();
const copy = useCopy();

const isBacklog = computed(() => meta.task.state === "backlog");
const path = computed(() => TicketBoard.pathOf(meta, isRefining));
const review = computed(() => TicketBoard.reviewOf(meta));
const column = computed(() => TicketBoard.columnOf(meta.task.state)?.title ?? meta.task.state);
const needsPr = computed(() => !!task.projects.find((one) => one.key === meta.task.project)?.needsPr);
// The team is a named thing in the head's line, so it is Ink's channel tag that opens its channel.
const team = computed(() => (meta.task.team ? Tasks.nameOf(sc.catalogue.value, meta.task.team) : undefined));
const where = computed(() => {
  const home = meta.task.domain ? deslug(meta.task.domain) : "No team yet";
  return `${home}, in ${column.value}`;
});
const openTeam = (): void => {
  if (meta.task.team) channel.land({ slug: meta.task.team });
};
const lead = computed(() => {
  const { team } = meta.task;
  const seat = team ? Tasks.railOf(sc.sessions.value, team).find((one) => one.seat?.role === "AL") : undefined;
  return seat ? faceOf({ name: seat.agent?.name ?? nameOf(seat), role: "AL" }) : undefined;
});

// A label or a move picked in the head fails under the head, until the next pick starts.
const failure = ref<string>();

const pick = async (key: string): Promise<void> => {
  if (key === "todo") return todo.value?.open();
  const label = TicketBoard.LABELS.find((one) => one === key);
  if (!label) return;
  failure.value = undefined;
  failure.value = await ticket.set(meta.slug, { label });
};

const move = async (testing: Tester[]): Promise<void> => {
  todo.value?.close();
  failure.value = undefined;
  failure.value = await ticket.move({ slug: meta.slug, state: "todo", testing });
  if (!failure.value) ticket.toBoard();
};
</script>

<template>
  <header class="head">
    <div class="row">
      <template v-if="isBacklog">
        <TicketSteps pressable :steps="path" @pick="pick" />
        <Popover ref="todo" placement="bottom" width="w-80">
          <template #trigger><span class="anchor" /></template>
          <TicketTesters :needs-pr="needsPr" @cancel="todo?.close()" @move="move" />
        </Popover>
      </template>
      <TicketSteps v-else-if="meta.task.state === 'review'" :steps="review" />
      <Badge v-else>{{ column }}</Badge>
      <span class="grow" />
      <Popover placement="bottom" width="w-72">
        <template #trigger>
          <Tooltip :label="meta.task.parent ? 'Bug, priority, team and parent' : 'Bug, priority and team'">
            <IconButton icon="more" label="Ticket settings" size="sm" />
          </Tooltip>
        </template>
        <template #default="{ close }">
          <TicketFields :meta="meta" @close="close" />
        </template>
      </Popover>
      <Tooltip :label="isFull ? 'Back to the panel' : 'Open as a full page'">
        <IconButton
          :icon="isFull ? 'minimize' : 'maximize'"
          :label="isFull ? 'Back to the panel' : 'Open as a full page'"
          size="sm"
          @click="emit('full')"
        />
      </Tooltip>
      <Tooltip kbd="esc" label="Close ticket">
        <IconButton icon="x" label="Close ticket" size="sm" @click="ticket.toBoard()" />
      </Tooltip>
    </div>
    <div class="named">
      <div class="heading">
        <Tooltip v-if="meta.task.id" label="Copy the id">
          <button class="id plain-button focusable" type="button" @click="copy(meta.task.id, `Copied ${meta.task.id}`)">
            {{ meta.task.id }}
          </button>
        </Tooltip>
        <h2 class="title">{{ meta.title }}</h2>
      </div>
      <p class="meta">
        <AgentAvatar v-if="lead" :animated="!isRefining" :size="18" v-bind="lead" />
        <span v-if="lead" class="lead">{{ lead.name }}</span>
        <template v-if="team">
          <Tag kind="channel" @click="openTeam">{{ team.name }}</Tag>
          <span v-if="team.domain">{{ team.domain }}</span>
        </template>
        <span v-else>{{ where }}</span>
      </p>
      <ErrorLine v-if="failure" :text="failure" />
    </div>
  </header>
</template>

<style scoped>
.head {
  @apply flex flex-none flex-col gap-1 pr-3 pl-6;
}

.row {
  @apply flex h-13 items-center gap-2;
}

.grow {
  @apply flex-1;
}

.anchor {
  @apply block size-0;
}

.named {
  @apply flex flex-col gap-2 pr-3 pb-3;
}

.heading {
  @apply flex items-baseline gap-2;
}

.id {
  @apply inline-flex h-6 flex-none items-center rounded-full border-0 bg-surface-raised px-2 ink-label text-ink-secondary hover:text-ink;
}

.title {
  @apply m-0 min-w-0 ink-text-heading text-pretty;
}

.meta {
  @apply m-0 flex items-center gap-2 ink-text-small text-ink-secondary;
}

.lead {
  @apply text-ink;
}
</style>
