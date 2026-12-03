<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";

const { isRunning, phase, startedAt } = defineProps<{ isRunning: boolean; phase: string; startedAt?: number }>();

const turn = $turn();

const view = computed(() => TurnBoard.of(turn.board, { isRunning, isWhole: turn.isWhole }));
const head = computed(() => (isRunning ? (view.value.head ?? phase) : view.value.rest));
const meta = computed(() =>
  isRunning && startedAt ? TurnFigures.liveLine(turn.now - startedAt, turn.live) : undefined,
);
const metaTip = computed(() => (turn.live ? TurnFigures.liveTip(turn.live) : undefined));
</script>

<template>
  <section class="board" aria-label="Claude's board" data-region="turn-board">
    <div class="line">
      <ConversationTurnMark v-if="view.on" :is-running="isRunning" :item="view.on" />
      <span v-else-if="isRunning" class="doing" aria-hidden="true" />
      <Tooltip class="grow" :label="metaTip ?? (turn.isFolded ? 'Opens the board' : 'Folds the board')">
        <button class="fold plain-button focusable" type="button" :aria-expanded="!turn.isFolded" @click="turn.fold()">
          <span class="head">{{ head }}</span>
          <span v-if="meta" class="meta">{{ meta }}</span>
          <Icon class="chevron" :name="turn.isFolded ? 'chevronUp' : 'chevronDown'" :size="12" />
        </button>
      </Tooltip>
    </div>
    <Transition name="unfold">
      <div v-if="!turn.isFolded && (view.items.length || view.more)" class="body">
        <div class="items" role="list" :data-whole="turn.isWhole">
          <div v-for="item in view.items" :key="item.id" class="item" role="listitem" :data-status="item.status">
            <ConversationTurnMark :is-running="isRunning" :item="item" />
            <span class="subject">{{ item.subject }}</span>
          </div>
        </div>
        <Tooltip v-if="view.more" :label="turn.isWhole ? 'Back to what is open' : 'Shows every item'">
          <button class="more plain-button focusable" type="button" @click="turn.isWhole = !turn.isWhole">
            {{ view.more }}
          </button>
        </Tooltip>
      </div>
    </Transition>
  </section>
</template>

<style scoped>
.board {
  @apply flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface;
}

.line {
  @apply flex h-8.5 flex-none items-center gap-2 pl-3 text-ink;
}

.grow {
  @apply h-full min-w-0 flex-1;
}

.fold {
  @apply flex h-full w-full min-w-0 items-center gap-2 border-0 bg-transparent pr-2 text-left text-ink;
}

@media (hover: hover) and (pointer: fine) {
  .line:hover {
    @apply bg-surface-raised;
  }

  .more:hover {
    @apply text-ink;
  }
}

.doing {
  @apply size-2 flex-none rounded-xs bg-invert;
}

.head,
.subject {
  @apply min-w-0 flex-1 overflow-hidden whitespace-nowrap;
  mask-image: linear-gradient(to right, black calc(100% - 16px), transparent);
}

.head {
  @apply ink-text-small font-medium;
}

.meta {
  @apply flex-none ink-text-meta whitespace-nowrap text-ink-secondary tabular-nums;
}

.chevron {
  @apply flex-none text-ink-secondary;
}

.body {
  @apply flex min-w-0 flex-col gap-0.5 px-3 pt-0.5 pb-2;
}

.items {
  @apply -ml-1.5 flex min-w-0 flex-col gap-0.5 pl-1.5;
}

.items[data-whole="true"] {
  @apply max-h-66 overflow-y-auto;
  mask-image: linear-gradient(to bottom, black calc(100% - 24px), transparent);
}

.item {
  @apply flex min-h-5 min-w-0 items-center gap-2;
}

.subject {
  @apply ink-text-caption font-medium leading-normal text-ink-secondary;
}

.item[data-status="in_progress"] .subject {
  @apply ink-text-caption font-medium text-ink;
}

.item[data-status="completed"] .subject {
  @apply ink-text-caption text-ink-tertiary;
}

.more {
  @apply mt-0.5 ml-4 self-start border-0 bg-transparent p-0 ink-text-meta leading-4 text-ink-secondary;
}

.unfold-enter-active,
.unfold-leave-active {
  transition:
    opacity var(--duration-base) var(--ease-out),
    transform var(--duration-base) var(--ease-out);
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
