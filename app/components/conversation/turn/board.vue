<script lang="ts" setup>
import { Check, ChevronDown, ChevronUp } from "@lucide/vue";

const { isRunning, phase, startedAt } = defineProps<{ isRunning: boolean; phase: string; startedAt?: number }>();

const turn = $turn();

const view = computed(() => TurnBoard.of(turn.state.board, { isRunning, isWhole: turn.isWhole }));
const head = computed(() => (isRunning ? (view.value.head ?? phase) : view.value.rest));
const meta = computed(() =>
  isRunning && startedAt ? TurnFigures.liveLine(turn.now - startedAt, turn.live) : undefined,
);
const metaTip = computed(() => (turn.live ? TurnFigures.liveTip(turn.live) : undefined));
</script>

<template>
  <section class="board" aria-label="Claude's board" data-region="turn-board">
    <button
      class="line plain-button focusable"
      type="button"
      :aria-expanded="!turn.isFolded"
      :data-tip="turn.isFolded ? 'Opens the board' : 'Folds the board'"
      @click="turn.fold()"
    >
      <span v-if="isRunning" class="doing" aria-hidden="true" />
      <span class="head" :class="{ shimmer: isRunning }">{{ head }}</span>
      <span v-if="meta" class="meta" :data-tip="metaTip">{{ meta }}</span>
      <UiIcon class="chevron" :icon="turn.isFolded ? ChevronUp : ChevronDown" size="xs" />
    </button>
    <Transition name="unfold">
      <div v-if="!turn.isFolded && (view.items.length || view.more)" class="body">
        <div class="items" role="list" :data-whole="turn.isWhole">
          <div v-for="item in view.items" :key="item.id" class="item" role="listitem" :data-status="item.status">
            <UiIcon v-if="item.status === 'completed'" class="tick" :icon="Check" size="xs" />
            <span v-else class="mark" aria-hidden="true" />
            <span class="subject">{{ item.subject }}</span>
          </div>
        </div>
        <button
          v-if="view.more"
          class="more plain-button focusable"
          type="button"
          :data-tip="turn.isWhole ? 'Back to what is open' : 'Shows every item'"
          @click="turn.isWhole = !turn.isWhole"
        >
          {{ view.more }}
        </button>
      </div>
    </Transition>
  </section>
</template>

<style scoped>
.board {
  @apply flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-raised;
}

.line {
  @apply flex h-8.5 flex-none items-center gap-2 border-0 bg-transparent pr-2 pl-3 text-left text-fg;
}

@media (hover: hover) and (pointer: fine) {
  .line:hover {
    @apply bg-sunken;
  }

  .more:hover {
    @apply text-fg;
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

.meta {
  @apply flex-none typo-mono-micro whitespace-nowrap text-muted tabular-nums;
}

.chevron {
  @apply flex-none text-muted;
}

.body {
  @apply flex min-w-0 flex-col gap-0.5 px-3 pt-0.5 pb-2;
}

.items {
  @apply flex min-w-0 flex-col gap-0.5;
}

.items[data-whole="true"] {
  @apply max-h-66 overflow-y-auto;
  mask-image: linear-gradient(to bottom, black calc(100% - 24px), transparent);
}

.item {
  @apply flex min-h-5 min-w-0 items-center gap-2;
}

.mark {
  @apply box-border size-2 flex-none rounded-xs border border-border-strong;
}

.item[data-status="in_progress"] .mark {
  @apply border-0 bg-primary;
}

.tick {
  @apply -mx-px size-2.5 flex-none text-subtle;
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

.more {
  @apply mt-0.5 ml-4 self-start border-0 bg-transparent p-0 typo-mono-micro leading-4 text-muted;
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
