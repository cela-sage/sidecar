<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import type { ReactionItem } from "~/utils/channel-view";

const { isLocked = false, reactions } = defineProps<{ isLocked?: boolean; reactions: ReactionItem[] }>();
const emit = defineEmits<{ add: [anchor: HTMLElement]; toggle: [reaction: ReactionItem] }>();

const labelOf = ({ code, count, emoji, names, own }: ReactionItem): string =>
  `${code ? `:${code}:` : emoji} ${count}: ${names} reacted${own ? ", click to remove yours" : ", click to add yours"}`;

const tipOf = ({ code, names, own }: ReactionItem): string =>
  `${names} reacted${code ? ` with :${code}:` : ""}${own ? ", click to remove yours" : ""}`;

const anchorOf = ({ currentTarget }: Event): HTMLElement => {
  if (!(currentTarget instanceof HTMLElement)) throw new TypeError("The add button fires from its own element");
  return currentTarget;
};
</script>

<template>
  <div v-if="reactions.length" class="reactions" role="group" aria-label="Reactions">
    <Tooltip v-for="one in reactions" :key="one.emoji" :label="tipOf(one)">
      <button
        class="pill focusable"
        :aria-label="labelOf(one)"
        :aria-pressed="one.own"
        :data-gone="one.gone"
        :data-own="one.own"
        :disabled="isLocked"
        type="button"
        @click="emit('toggle', one)"
      >
        <span class="emoji">{{ one.emoji }}</span>
        <span class="count">{{ one.count }}</span>
      </button>
    </Tooltip>
    <Tooltip v-if="!isLocked" label="Add reaction"
      ><IconButton class="add" icon="plus" label="Add reaction" size="sm" @click="emit('add', anchorOf($event))"
    /></Tooltip>
  </div>
</template>

<style scoped>
.reactions {
  @apply mt-1 flex flex-wrap items-center gap-1;
}

.pill {
  @apply inline-flex h-6 items-center gap-1 rounded-full border-0 bg-surface-raised pr-2 pl-1.5 transition-colors duration-instant ease-out;
}

.pill:disabled {
  @apply cursor-default;
}

.pill[data-own="true"] {
  @apply bg-line;
}

.emoji {
  @apply text-base leading-none;
}

.count {
  @apply ink-text-caption font-medium text-ink tabular-nums;
}

.pill[data-gone="true"] .emoji {
  @apply opacity-60 grayscale;
}

.pill[data-gone="true"] .count {
  @apply text-ink-tertiary;
}

@media (hover: hover) and (pointer: fine) {
  .pill:not(:disabled):hover {
    @apply bg-line;
  }
}

.add {
  @apply opacity-0 transition-opacity duration-instant ease-out;
}

.reactions:hover .add,
.add:focus-within {
  @apply opacity-100;
}

@media (prefers-reduced-motion: reduce) {
  .pill,
  .add {
    @apply transition-none;
  }
}
</style>
