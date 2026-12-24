<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import type { ReactionItem } from "~/utils/channel/post";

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
        class="pill plain-button focusable"
        :aria-label="labelOf(one)"
        :aria-pressed="one.own"
        :data-gone="one.gone"
        :disabled="isLocked"
        type="button"
        @click="emit('toggle', one)"
      >
        {{ one.emoji }}<span v-if="one.count > 1" class="count">{{ one.count }}</span>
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
  @apply inline-flex h-7.5 items-center gap-1.5 rounded-full bg-(--ink-fill,var(--surface-raised)) px-2.5 ink-text-body transition-colors duration-quick ease-out;
}

.pill:enabled:hover {
  @apply bg-line;
}

.pill[aria-pressed="true"] {
  @apply ring-1 ring-line-strong ring-inset;
}

.count {
  @apply ink-text-small text-ink-secondary tabular-nums;
}

/* A reaction whose agent is gone stays, its count quieter. */
.pill[data-gone="true"] {
  @apply opacity-60;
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
