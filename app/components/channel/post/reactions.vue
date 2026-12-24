<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import type { ReactionItem } from "~/types/reaction";

const { isLocked = false, reactions } = defineProps<{ isLocked?: boolean; reactions: ReactionItem[] }>();
const emit = defineEmits<{ add: [anchor: HTMLElement]; toggle: [reaction: ReactionItem] }>();

const anchorOf = ({ currentTarget }: Event): HTMLElement => {
  if (!(currentTarget instanceof HTMLElement)) throw new TypeError("The add button fires from its own element");
  return currentTarget;
};
</script>

<template>
  <div v-if="reactions.length" class="reactions" role="group" aria-label="Reactions">
    <ReactionPill
      v-for="one in reactions"
      :key="one.emoji"
      :is-locked="isLocked"
      :reaction="one"
      @toggle="emit('toggle', one)"
    />
    <Tooltip v-if="!isLocked" label="Add reaction"
      ><IconButton class="add" icon="plus" label="Add reaction" size="sm" @click="emit('add', anchorOf($event))"
    /></Tooltip>
  </div>
</template>

<style scoped>
.reactions {
  @apply mt-1 flex flex-wrap items-center gap-1;
}

.add {
  @apply opacity-0 transition-opacity duration-instant ease-out;
}

.reactions:hover .add,
.add:focus-within {
  @apply opacity-100;
}

@media (prefers-reduced-motion: reduce) {
  .add {
    @apply transition-none;
  }
}
</style>
