<script lang="ts" setup>
import { ChevronRight } from "@lucide/vue";
import type { ConversationTurn } from "~/utils/conversation-turn";

const { conversation, isLive, results, turns } = defineProps<{
  conversation: string;
  isLive: boolean;
  results: Map<string, ConversationTurn>;
  turns: ConversationTurn[];
}>();

const isOpen = ref(false);
const hasOpened = ref(false);
const body = useTemplateRef<HTMLElement>("body");

const summary = computed(() => ToolGroup.summaryOf(turns));
const now = computed(() => (isLive ? ToolGroup.nowOf(turns) : undefined));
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
      <span v-if="now" :key="now.text" class="now" :data-say="now.isSay">{{ now.text }}</span>
      <UiIcon class="chevron" :icon="ChevronRight" size="xs" />
    </button>
    <div ref="body" class="body">
      <div class="inner">
        <div v-if="hasOpened" class="items">
          <div
            v-for="(item, at) in items"
            :key="item.key"
            class="item"
            :data-kind="item.kind"
            :style="{ '--at': at }"
          >
            <ConversationTools v-if="item.kind === 'tools'" :is-busy="isLive" :results="results" :turns="item.turns" />
            <p v-else-if="item.kind === 'note'" class="note mono-meta">{{ item.turn.text }}</p>
            <Prose v-else can-run :conversation="conversation" :value="item.turn.text" />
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
  @apply -mx-2 flex min-h-7 min-w-0 items-center gap-2 rounded-lg border-0 bg-transparent px-2 py-0.5 text-left text-muted transition-colors duration-(--duration-fast) ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .head:hover {
    @apply bg-sunken text-fg;
  }
}

.dot {
  @apply size-1.5 flex-none rounded-full bg-subtle transition-colors duration-(--duration-base);
}

.group[data-running="true"] .dot {
  @apply bg-primary breathe;
}

.summary {
  @apply flex-none typo-body-medium whitespace-nowrap;
}

.group[data-running="true"] .summary {
  @apply text-fg;
}

.now {
  @apply min-w-0 flex-1 truncate typo-mono-meta;
}

.now[data-say="false"] {
  @apply shimmer;
}

.now[data-say="true"] {
  @apply font-sans typo-body text-fg;
}

.group[data-running="true"] :is(.summary, .now) {
  animation: rise var(--duration-snappy) var(--ease-out);
}

.chevron {
  @apply ml-auto flex-none text-subtle transition-transform duration-(--duration-snappy) ease-out;
}

.group[data-open="true"] .chevron {
  @apply rotate-90;
}

.body {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows var(--duration-fast) var(--ease-out);
}

.group[data-open="true"] .body {
  grid-template-rows: 1fr;
  transition-duration: var(--duration-moderate);
}

.inner {
  @apply min-h-0 overflow-hidden;
}

.items {
  @apply mt-1 mb-1.5 ml-0.5 flex flex-col border-l border-l-border py-0.5 pl-3.75;
}

.item {
  @apply min-w-0 translate-y-1 opacity-0 transition duration-(--duration-fast) ease-out;
}

.group[data-open="true"] .item {
  @apply translate-y-0 opacity-100 duration-(--duration-snappy);
  transition-delay: calc(min(var(--at), 6) * var(--duration-instant));
}

.item[data-kind="say"] {
  @apply my-1;
}

.note {
  @apply m-0 text-subtle normal-case;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(6px);
    filter: blur(2px);
  }
  to {
    opacity: 1;
    transform: none;
    filter: none;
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

  .group[data-running="true"] :is(.summary, .now) {
    animation: none;
  }

  .item {
    @apply translate-y-0;
  }
}
</style>
