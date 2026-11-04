<script lang="ts" setup>
import { AlignLeft, ChevronRight, Code, Heading, List, MessageSquare, SquareTerminal } from "@lucide/vue";
import type { Component } from "vue";
import type { FoldKind } from "~/utils/prose-folds";

const { isMono = false, lead, meta, of, words } = defineProps<{
  isMono?: boolean;
  lead?: string;
  meta: string;
  of: FoldKind;
  words: string;
}>();
defineEmits<{ show: [] }>();

const ICONS: Record<FoldKind, Component> = {
  code: Code,
  list: List,
  paragraph: AlignLeft,
  section: Heading,
  tools: SquareTerminal,
  turn: MessageSquare,
};
</script>

<template>
  <button
    class="fold-stub plain-button focusable"
    type="button"
    :aria-expanded="false"
    :aria-label="`Hidden ${of}: ${lead || words}. Show it`"
    :data-fold="of"
    @click="$emit('show')"
  >
    <UiIcon class="chevron" :icon="ChevronRight" size="xs" />
    <UiIcon class="kind" :icon="ICONS[of]" size="xs" />
    <span class="text">
      <span v-if="lead" class="lead" :data-alone="!words" :data-mono="isMono">{{ lead }}</span>
      <span class="words">{{ words }}</span>
    </span>
    <span class="meta">{{ meta }}</span>
    <span class="show">Show</span>
  </button>
</template>

<style scoped>
.fold-stub {
  @apply flex h-8 w-full min-w-0 items-center gap-2 rounded-field border-0 bg-sunken pr-3 pl-2.5 text-left text-fg;
}

@media (hover: hover) and (pointer: fine) {
  .fold-stub:hover {
    @apply inset-ring-1 inset-ring-border-strong;
  }

  .fold-stub:hover .chevron {
    @apply text-fg;
  }

  .fold-stub:hover .show {
    @apply inline;
  }
}

.fold-stub:focus-visible .show {
  @apply inline;
}

.chevron {
  @apply flex-none text-subtle;
}

.kind {
  @apply flex-none text-muted;
}

.text {
  @apply flex min-w-0 flex-1 items-baseline gap-1.75 overflow-hidden whitespace-nowrap;
}

.lead {
  @apply max-w-3/5 min-w-0 truncate typo-caption font-semibold text-fg;
}

.lead[data-alone="true"] {
  @apply max-w-full;
}

.lead[data-mono="true"] {
  @apply font-mono typo-mono-micro;
}

.words {
  @apply min-w-0 flex-1 truncate typo-caption text-muted;
}

.meta {
  @apply flex-none typo-mono-micro text-subtle;
}

.show {
  @apply hidden flex-none typo-caption font-semibold text-fg;
}
</style>
