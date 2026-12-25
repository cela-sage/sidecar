<script lang="ts" setup>
import { IconButton, Reaction, Tooltip, type ReactionItem } from "@cela/design";

const { isLocked = false, reactions } = defineProps<{ isLocked?: boolean; reactions: ReactionItem[] }>();
const emit = defineEmits<{ add: [button: HTMLElement]; toggle: [reaction: ReactionItem] }>();
</script>

<template>
  <div v-if="reactions.length" class="reactions" role="group" aria-label="Reactions">
    <Reaction v-for="one in reactions" :key="one.emoji" v-bind="one" :locked="isLocked" @toggle="emit('toggle', one)" />
    <Tooltip v-if="!isLocked" label="Add reaction">
      <IconButton class="add" icon="plus" label="Add reaction" size="sm" @click="emit('add', buttonOf($event))" />
    </Tooltip>
  </div>
</template>

<style scoped>
.reactions {
  @apply mt-1 flex flex-wrap items-center gap-1;
}

.add {
  @apply opacity-0 transition-opacity duration-instant ease-out motion-reduce:transition-none;
}

.reactions:hover .add,
.add:focus-within {
  @apply opacity-100;
}
</style>
