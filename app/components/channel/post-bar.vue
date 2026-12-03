<script lang="ts" setup>
import { EllipsisVertical, MessageSquareText, SmilePlus } from "@lucide/vue";
import type { ReactionItem } from "~/utils/channel-view";

const QUICK = [
  { emoji: "✅", code: "white_check_mark" },
  { emoji: "👀", code: "eyes" },
  { emoji: "👍", code: "+1" },
];

const {
  canReply,
  hasMore = true,
  isMoreOpen,
  isPicking,
  reactions,
} = defineProps<{
  canReply: boolean;
  hasMore?: boolean;
  isMoreOpen: boolean;
  isPicking: boolean;
  reactions: ReactionItem[];
}>();
const emit = defineEmits<{
  add: [anchor: HTMLElement];
  more: [anchor: HTMLElement];
  quick: [emoji: string];
  reply: [];
}>();

const barOf = ({ currentTarget }: Event): HTMLElement => {
  if (!(currentTarget instanceof HTMLElement)) throw new TypeError("A bar action fires from its own button");
  return currentTarget.closest<HTMLElement>("[role=toolbar]") ?? currentTarget;
};

const isOwn = (emoji: string): boolean => !!reactions.find((one) => one.emoji === emoji)?.own;
</script>

<template>
  <div class="bar" role="toolbar" aria-label="Message actions" :data-open="isPicking || isMoreOpen">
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
      @click="emit('add', barOf($event))"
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
    <button
      v-if="hasMore"
      class="action focusable"
      aria-haspopup="menu"
      aria-label="More actions"
      :aria-expanded="isMoreOpen"
      data-tip="More actions"
      data-tip-align="center"
      data-tip-side="top"
      :data-on="isMoreOpen"
      type="button"
      @click="emit('more', barOf($event))"
    >
      <UiIcon :icon="EllipsisVertical" size="sm" />
    </button>
  </div>
</template>

<style scoped>
.bar {
  @apply absolute -top-4 right-3 z-10 inline-flex h-9.5 items-center gap-0.5 rounded-xl border border-line bg-surface p-0.75 opacity-0 shadow-float transition-opacity duration-quick ease-out;
  pointer-events: none;
}

.bar[data-open="true"] {
  @apply opacity-100;
  pointer-events: auto;
}

.action {
  @apply inline-flex h-7.5 w-8 items-center justify-center rounded-lg border-0 bg-transparent p-0 text-ink-secondary;
}

.action[data-on="true"] {
  @apply bg-surface-raised text-ink;
}

.quick {
  @apply text-lg leading-none;
}

.action[aria-pressed="true"] {
  @apply bg-surface-raised;
}

.sep {
  @apply mx-0.75 h-5 w-px flex-none bg-line;
}

@media (hover: hover) and (pointer: fine) {
  .action:hover {
    @apply bg-surface-raised text-ink;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bar {
    @apply transition-none;
  }
}
</style>
