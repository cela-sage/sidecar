<script lang="ts" setup>
import { MessageSquareText, SmilePlus } from "@lucide/vue";
import type { ReactionItem } from "~/utils/channel-view";

const QUICK = [
  { emoji: "✅", code: "white_check_mark" },
  { emoji: "👀", code: "eyes" },
  { emoji: "👍", code: "+1" },
];

const { canReply, isPicking, reactions } = defineProps<{
  canReply: boolean;
  isPicking: boolean;
  reactions: ReactionItem[];
}>();
const emit = defineEmits<{ add: [anchor: HTMLElement]; quick: [emoji: string]; reply: [] }>();

const isOwn = (emoji: string): boolean => !!reactions.find((one) => one.emoji === emoji)?.own;
</script>

<template>
  <div class="bar" role="toolbar" aria-label="Message actions" :data-open="isPicking">
    <button
      v-for="one in QUICK"
      :key="one.emoji"
      class="action focusable"
      :aria-label="`React with :${one.code}:`"
      :aria-pressed="isOwn(one.emoji)"
      :data-tip="`React with :${one.code}:`"
      data-tip-align="center"
      data-tip-side="top"
      type="button"
      @click="emit('quick', one.emoji)"
    >
      <span class="quick">{{ one.emoji }}</span>
    </button>
    <span class="sep" aria-hidden="true" />
    <button
      class="action focusable"
      aria-label="Add reaction"
      :aria-expanded="isPicking"
      data-tip="Add reaction"
      data-tip-align="center"
      data-tip-side="top"
      :data-on="isPicking"
      type="button"
      @click="emit('add', ($event.currentTarget as HTMLElement).closest<HTMLElement>('[role=toolbar]') ?? ($event.currentTarget as HTMLElement))"
    >
      <UiIcon :icon="SmilePlus" size="sm" />
    </button>
    <button
      v-if="canReply"
      class="action focusable"
      aria-label="Reply in thread"
      data-tip="Reply in thread"
      data-tip-align="center"
      data-tip-side="top"
      type="button"
      @click="emit('reply')"
    >
      <UiIcon :icon="MessageSquareText" size="sm" />
    </button>
  </div>
</template>

<style scoped>
.bar {
  @apply absolute -top-3.5 right-3 z-10 inline-flex h-9.5 items-center gap-0.5 rounded-xl border border-border bg-raised p-0.75 opacity-0 shadow-md transition-opacity duration-(--duration-fast) ease-out;
  pointer-events: none;
}

:global(.post:hover) .bar,
:global(.post:focus-within) .bar,
.bar[data-open="true"] {
  @apply opacity-100;
  pointer-events: auto;
}

.action {
  @apply inline-flex h-7.5 w-8 items-center justify-center rounded-lg border-0 bg-transparent p-0 text-muted;
}

.action[data-on="true"] {
  @apply bg-sunken text-fg;
}

.quick {
  @apply text-lg leading-none;
}

.action[aria-pressed="true"] {
  @apply bg-primary-soft;
}

.sep {
  @apply mx-0.75 h-5 w-px flex-none bg-border;
}

@media (hover: hover) and (pointer: fine) {
  .action:hover {
    @apply bg-sunken text-fg;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bar {
    @apply transition-none;
  }
}
</style>
