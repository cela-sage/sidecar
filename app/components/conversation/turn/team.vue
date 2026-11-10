<script lang="ts" setup>
import { ChevronDown, ChevronUp } from "@lucide/vue";
import type { BoardItem, TeamBoard } from "~~/shared/types/turn";
import type { BoardLead } from "~/components/conversation/turn/mark.vue";
import type { OrgConversation } from "~/utils/org";

const { board, isRunning } = defineProps<{ board: TeamBoard; isRunning: boolean }>();

const sc = useSidecar();
const turn = $turn();
const tree = useOrgTree();
const showsVerified = ref(false);

const rowOf = (key: string): OrgConversation | undefined => Org.placeOf(tree.value, key)?.row;
const ownerRows = (key?: string): OrgConversation[] => {
  const row = key ? rowOf(key) : undefined;
  return row ? [row] : [];
};
const nameOf = (key: string): string => {
  const row = rowOf(key);
  return row?.agent?.name ?? row?.name ?? key;
};
const lead = computed((): BoardLead | undefined =>
  board.lead ? { key: board.lead, name: nameOf(board.lead) } : undefined,
);

const view = computed(() =>
  TurnBoard.teamOf(board, {
    me: sc.sessionKey.value ?? "",
    isWaiting: (key) => Org.isForYou(rowOf(key)?.mark),
    leadName: lead.value?.name ?? "The Accountable Lead",
  }),
);

const step = computed((): BoardItem | undefined => turn.board.find((one) => one.status === "in_progress"));
const head = computed(() => {
  if (view.value.isEmpty) return "No tasks yet";
  if (view.value.isVerified) return `All ${board.tasks.length} verified`;
  return view.value.mine ? (step.value?.doing ?? step.value?.subject ?? view.value.mine.subject) : "Team board";
});
const isMoving = computed(() => isRunning && !!view.value.mine);
const isFolded = computed(() => (view.value.isVerified ? !showsVerified.value : turn.isFolded));
const tip = computed(() => (isFolded.value ? "Opens the board" : "Folds the board"));

const fold = (): void => {
  if (view.value.isVerified) showsVerified.value = !showsVerified.value;
  else turn.fold();
};
</script>

<template>
  <section class="board" aria-label="Team board" data-region="turn-team-board">
    <div v-if="view.isEmpty" class="line" :aria-label="head">
      <span class="head" data-quiet="true">{{ head }}</span>
      <span class="meta">{{ view.meta }}</span>
    </div>
    <button
      v-else
      class="line toggle plain-button focusable"
      type="button"
      :aria-expanded="!isFolded"
      :data-tip="tip"
      @click="fold"
    >
      <span v-if="isMoving" class="doing" aria-hidden="true" />
      <span class="head" :class="{ shimmer: isMoving }" :data-quiet="view.isVerified">{{ head }}</span>
      <span class="meta" :data-tip="view.countTip">{{ view.meta }}</span>
      <UiIcon class="chevron" :icon="isFolded ? ChevronUp : ChevronDown" size="xs" />
    </button>
    <Transition name="unfold">
      <div v-if="!isFolded && !view.isEmpty" class="body">
        <div class="items" role="list">
          <template v-for="row in view.rows" :key="row.task.id">
            <div class="item" role="listitem" :data-status="row.task.status">
              <ConversationTurnMark :is-running="isRunning" :is-waiting="row.isWaiting" :item="row.task" :lead="lead" />
              <span class="subject">{{ row.task.subject }}</span>
              <span v-if="row.note" class="note" :data-waiting="row.isWaiting">{{ row.note }}</span>
              <OrgFaces :rows="ownerRows(row.task.owner)" />
              <span v-if="row.task.owner" class="owner">{{ nameOf(row.task.owner) }}</span>
            </div>
            <template v-if="row.isMine">
              <div v-for="one in turn.board" :key="one.id" class="item step" role="listitem" :data-status="one.status">
                <ConversationTurnMark :is-running="isRunning" :item="one" />
                <span class="subject">{{ one.subject }}</span>
              </div>
            </template>
          </template>
        </div>
      </div>
    </Transition>
  </section>
</template>

<style scoped>
.board {
  @apply flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-raised;
}

.line {
  @apply flex h-8.5 flex-none items-center gap-2 pr-2 pl-3 text-fg;
}

.toggle {
  @apply w-full border-0 bg-transparent text-left;
}

@media (hover: hover) and (pointer: fine) {
  .toggle:hover {
    @apply bg-sunken;
  }
}

.doing {
  @apply size-2 flex-none rounded-xs bg-primary;
}

.head,
.subject {
  @apply min-w-0 flex-1 overflow-hidden whitespace-nowrap;
  mask-image: linear-gradient(to right, black calc(100% - 16px), transparent);
}

.head {
  @apply typo-body-strong;
}

.head[data-quiet="true"] {
  @apply text-muted;
}

.meta {
  @apply flex-none typo-mono-micro whitespace-nowrap text-muted tabular-nums;
}

.chevron {
  @apply flex-none text-muted;
}

.body {
  @apply flex min-w-0 flex-col px-3 pt-0.5 pb-2;
}

.items {
  @apply -ml-1.5 flex max-h-66 min-w-0 flex-col gap-0.5 overflow-y-auto pl-1.5;
}

.item {
  @apply flex min-h-5.5 min-w-0 items-center gap-2;
}

.step {
  @apply pl-5.5;
}

.subject {
  @apply typo-caption-medium leading-normal text-muted;
}

.item[data-status="in_progress"] .subject {
  @apply typo-caption-strong text-fg;
}

.item[data-status="completed"] .subject {
  @apply typo-caption text-subtle;
}

.note {
  @apply flex-none typo-mono-micro text-muted;
}

.note[data-waiting="true"] {
  @apply text-error;
}

.owner {
  @apply flex-none typo-caption-medium text-fg;
}

.item[data-status="completed"] .owner {
  @apply text-muted;
}

.unfold-enter-active,
.unfold-leave-active {
  transition:
    opacity var(--duration-moderate) var(--ease-drawer),
    transform var(--duration-moderate) var(--ease-drawer);
}

.unfold-enter-from,
.unfold-leave-to {
  @apply -translate-y-1 opacity-0;
}

@media (prefers-reduced-motion: reduce) {
  .unfold-enter-active,
  .unfold-leave-active {
    transition: none;
  }
}
</style>
