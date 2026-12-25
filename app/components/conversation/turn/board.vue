<script lang="ts" setup>
import { Button, ErrorLine, Tooltip } from "@cela/design";

const { isRunning } = defineProps<{ isRunning: boolean }>();

const { turn } = $conversation();

const view = computed(() => TurnBoard.of(turn.board, { isRunning, isWhole: turn.isWhole }));
const failed = ref<Partial<Record<string, string>>>({});
// The current item's failure shows on the head line only while the list under it does not hold that item.
const lineFailure = computed(() => {
  const on = view.value.on;
  return on && !view.value.items.some((one) => one.id === on.id) ? failed.value[on.id] : undefined;
});

const tried = (id: string, failure: string | undefined): void => {
  failed.value = { ...failed.value, [id]: failure };
};
const head = computed(() => (isRunning ? (view.value.head ?? "Working") : view.value.rest));
</script>

<template>
  <section class="board" aria-label="The steps" data-region="turn-board">
    <div class="line">
      <ConversationTurnMark
        v-if="view.on"
        :is-running="isRunning"
        :item="view.on"
        @failed="tried(view.on.id, $event)"
      />
      <span v-else-if="isRunning" class="doing" aria-hidden="true" />
      <span class="head">{{ head }}</span>
    </div>
    <ErrorLine v-if="lineFailure" class="failed line-failed" :text="lineFailure" />
    <div v-if="view.items.length || view.more" class="body">
      <div class="items" role="list" :data-whole="turn.isWhole">
        <div v-for="item in view.items" :key="item.id" class="item" role="listitem" :data-status="item.status">
          <ConversationTurnMark :is-running="isRunning" :item="item" @failed="tried(item.id, $event)" />
          <span class="subject">{{ item.subject }}</span>
          <ErrorLine v-if="failed[item.id]" class="failed" :text="failed[item.id] ?? ''" />
        </div>
      </div>
      <Tooltip v-if="view.more" :label="turn.isWhole ? 'Back to what is open' : 'Shows every item'">
        <Button class="more" size="sm" variant="ghost" @click="turn.isWhole = !turn.isWhole">{{ view.more }}</Button>
      </Tooltip>
    </div>
  </section>
</template>

<style scoped>
.board {
  @apply flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface;
}

.line {
  @apply flex h-8.5 flex-none items-center gap-2 pl-3 text-ink;
}

.doing {
  @apply size-2 flex-none rounded-xs bg-invert;
}

.head,
.subject {
  @apply min-w-0 flex-1 truncate;
}

.head {
  @apply ink-text-small-strong;
}

.body {
  @apply flex min-w-0 flex-col gap-0.5 px-3 pt-0.5 pb-2;
}

.items {
  @apply -ml-1.5 flex min-w-0 flex-col gap-0.5 pl-1.5;
}

.items[data-whole="true"] {
  @apply max-h-66 overflow-y-auto;
}

.item {
  @apply flex min-h-5 min-w-0 flex-wrap items-center gap-x-2;
}

.failed {
  @apply basis-full pb-1 pl-7;
}

.line-failed {
  @apply pl-3;
}

.subject {
  @apply ink-text-caption-strong text-ink-secondary;
}

.item[data-status="in_progress"] .subject {
  @apply ink-text-caption-strong text-ink;
}

.item[data-status="completed"] .subject {
  @apply ink-text-caption text-ink-tertiary;
}

.more {
  @apply self-start;
}
</style>
