<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { ReactionItem } from "~/types/reaction";

const { isLocked = false, reaction } = defineProps<{ isLocked?: boolean; reaction: ReactionItem }>();
const emit = defineEmits<{ toggle: [] }>();

const label = computed(() => {
  const { code, count, emoji, names, own } = reaction;
  return `${code ? `:${code}:` : emoji} ${count}: ${names} reacted${own ? ", click to remove yours" : ", click to add yours"}`;
});
const tip = computed(() => {
  const { code, names, own } = reaction;
  return `${names} reacted${code ? ` with :${code}:` : ""}${own ? ", click to remove yours" : ""}`;
});
</script>

<template>
  <Tooltip :label="tip">
    <button
      class="pill plain-button focusable"
      :aria-label="label"
      :aria-pressed="reaction.own"
      :data-gone="reaction.gone"
      :disabled="isLocked"
      type="button"
      @click="emit('toggle')"
    >
      {{ reaction.emoji }}<span v-if="reaction.count > 1" class="count">{{ reaction.count }}</span>
    </button>
  </Tooltip>
</template>

<style scoped>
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

@media (prefers-reduced-motion: reduce) {
  .pill {
    @apply transition-none;
  }
}
</style>
