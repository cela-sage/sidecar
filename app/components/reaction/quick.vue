<script lang="ts" setup>
import type { ReactionItem } from "~/types/reaction";

const { emojis, reactions } = defineProps<{ emojis: readonly string[]; reactions: ReactionItem[] }>();
const emit = defineEmits<{ pick: [emoji: string] }>();

const isOwn = (emoji: string): boolean => !!reactions.find((one) => one.emoji === emoji)?.own;
</script>

<template>
  <button
    v-for="emoji in emojis"
    :key="emoji"
    class="quick plain-button focusable"
    :aria-label="`React with ${emoji}`"
    :aria-pressed="isOwn(emoji)"
    type="button"
    @click="emit('pick', emoji)"
  >
    {{ emoji }}
  </button>
</template>

<style scoped>
.quick {
  @apply grid size-7 place-items-center rounded-full border-0 bg-transparent p-0 ink-text-body-lg leading-none;
}

.quick:hover,
.quick[aria-pressed="true"] {
  @apply bg-line;
}
</style>
