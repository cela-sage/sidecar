<script lang="ts" setup>
import type { Talk } from "~/composables/conversation/talk";

const { color, talk } = defineProps<{
  /** What their bubbles wear, over the color of the chat this stands in. */
  color?: string;
  talk: Talk;
}>();

const slots = defineSlots<{ default?: () => unknown }>();

const hasWords = computed(
  () => !!slots.default || !!talk.blocks.value.length || !!talk.pending.value.length || talk.isTyping.value,
);
</script>

<template>
  <div
    v-if="hasWords"
    class="said"
    aria-live="polite"
    data-region="prompt-said"
    :style="{ '--ink-who': color ?? 'initial' }"
  >
    <div class="log">
      <ConversationStream :talk="talk" />
      <slot />
    </div>
  </div>
</template>

<style scoped>
/* Reversed for the same reason as the chat: the newest words stay in view as they come. */
.said {
  @apply @container/conversation flex max-h-85 scrollbar-none flex-col-reverse overflow-y-auto [--ink-fill:var(--surface)] [--surface-raised:var(--surface)];
  mask: linear-gradient(transparent, #000 --spacing(4.5));
  transition: max-height var(--duration-quick) var(--ease-out);
}

/* A bubble here has the colour that its buttons take in the chat, so inside it they step up. */
.said :deep(.ink-bubble) {
  --ink-fill: var(--line);
}

/* What opens under the words takes their room, so the prompt never outgrows a small window. */
.said:has(+ :not(:empty)) {
  @apply max-h-20;
}

.log {
  @apply flex flex-col gap-3.5 px-2 pt-4.5 pb-2;
}
</style>
