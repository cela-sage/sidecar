<script lang="ts" setup>
import { ChevronRight } from "@lucide/vue";
import type { ConversationTurn } from "~/utils/conversation-turn";

const { isLive, results, turns } = defineProps<{
  isLive: boolean;
  results: Map<string, ConversationTurn>;
  turns: ConversationTurn[];
}>();

const isOpen = ref(false);
const hasOpened = ref(false);
const body = useTemplateRef<HTMLElement>("body");

const summary = computed(() => ToolGroup.summaryOf(turns));
const items = computed(() => ToolGroup.itemsOf(turns));

// The first open draws the body folded and flushes its style, so the grid has a height to grow from.
const toggle = async (): Promise<void> => {
  if (!hasOpened.value) {
    hasOpened.value = true;
    await nextTick();
    body.value?.getBoundingClientRect();
  }
  isOpen.value = !isOpen.value;
};
</script>

<template>
  <section class="group" aria-label="What Claude did" :data-open="isOpen" :data-running="isLive">
    <button
      class="head plain-button focusable"
      type="button"
      :aria-expanded="isOpen"
      :data-tip="isOpen ? 'Fold the steps' : 'Show every step'"
      @click="toggle"
    >
      <span class="dot" aria-hidden="true" />
      <span :key="summary" class="summary">{{ summary }}</span>
      <UiIcon class="chevron" :icon="ChevronRight" size="xs" />
    </button>
    <div ref="body" class="body">
      <div class="inner">
        <div v-if="hasOpened" class="items">
          <div v-for="(item, at) in items" :key="item.key" class="item" :data-kind="item.kind" :style="{ '--at': at }">
            <ConversationTools v-if="item.kind === 'tools'" :is-busy="isLive" :results="results" :turns="item.turns" />
            <ConversationReport v-else-if="item.turn.out" :label="item.turn.text" :report="item.turn.out" />
            <p v-else class="note mono-meta">{{ item.turn.text }}</p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.group {
  @apply flex min-w-0 flex-col;
}

.head {
  @apply -mx-2 flex min-h-7 min-w-0 items-center gap-2 rounded-md border-0 bg-transparent px-2 py-0.5 text-left text-ink-secondary transition-colors duration-quick ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .head:hover {
    @apply bg-surface-raised text-ink;
  }
}

.dot {
  @apply size-1.5 flex-none rounded-full bg-ink-tertiary transition-colors duration-base;
}

.group[data-running="true"] .dot {
  @apply breathe bg-invert;
}

.summary {
  @apply flex-none ink-text-small font-medium whitespace-nowrap;
}

.group[data-running="true"] .summary {
  @apply text-ink;
}

.group[data-running="true"] .summary {
  animation: rise var(--duration-base) var(--ease-out);
}

.chevron {
  @apply ml-auto flex-none text-ink-tertiary transition-transform duration-base ease-out;
}

.group[data-open="true"] .chevron {
  @apply rotate-90;
}

.body {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows var(--duration-quick) var(--ease-out);
}

.group[data-open="true"] .body {
  grid-template-rows: 1fr;
  transition-duration: var(--duration-base);
}

.inner {
  @apply min-h-0 overflow-hidden;
}

.items {
  @apply mt-1 mb-1.5 ml-0.5 flex flex-col border-l border-l-border py-0.5 pl-3.75;
}

.item {
  @apply min-w-0 translate-y-1 opacity-0 transition duration-quick ease-out;
}

.group[data-open="true"] .item {
  @apply translate-y-0 opacity-100 duration-base;
  transition-delay: calc(min(var(--at), 6) * var(--duration-instant));
}

.note {
  @apply m-0 text-ink-tertiary normal-case;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(--spacing(1.5));
  }
}

@media (prefers-reduced-motion: reduce) {
  .head,
  .dot,
  .chevron,
  .body,
  .item {
    @apply transition-none;
  }

  .group[data-running="true"] .summary {
    animation: none;
  }

  .item {
    @apply translate-y-0;
  }
}
</style>
