<script lang="ts" setup>
import { Chip, IconButton, Tooltip } from "@cela/design";
import type { ReactionItem } from "~/utils/channel/view";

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
      <Chip
        class="pill"
        :aria-label="labelOf(one)"
        :data-gone="one.gone"
        :disabled="isLocked"
        :label="one.emoji"
        :pressed="one.own"
        :value="String(one.count)"
        @click="emit('toggle', one)"
      />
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
