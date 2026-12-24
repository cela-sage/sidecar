<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import type { ReactionItem } from "~/utils/channel/post";

const QUICK = ["✅", "👀", "👍"];

const { isPicking, reactions } = defineProps<{ isPicking: boolean; reactions: ReactionItem[] }>();
const emit = defineEmits<{ add: [anchor: HTMLElement]; link: []; quick: [emoji: string] }>();

const bar = useTemplateRef<HTMLElement>("bar");
const isOwn = (emoji: string): boolean => !!reactions.find((one) => one.emoji === emoji)?.own;

const add = (): void => {
  if (bar.value) emit("add", bar.value);
};
</script>

<template>
  <div ref="bar" class="bar" role="toolbar" aria-label="React" :data-open="isPicking">
    <button
      v-for="emoji in QUICK"
      :key="emoji"
      class="quick plain-button focusable"
      :aria-label="`React with ${emoji}`"
      :aria-pressed="isOwn(emoji)"
      type="button"
      @click="emit('quick', emoji)"
    >
      {{ emoji }}
    </button>
    <Tooltip label="Another reaction">
      <IconButton icon="plus" label="Another reaction" :pressed="isPicking" size="sm" @click="add" />
    </Tooltip>
    <Tooltip label="Copy the link">
      <IconButton icon="link" label="Copy the link" size="sm" @click="emit('link')" />
    </Tooltip>
  </div>
</template>

<style scoped>
.bar {
  @apply pointer-events-none absolute -top-4 right-3 z-10 inline-flex h-9 items-center gap-0.5 rounded-full bg-surface-raised p-0.5 opacity-0 shadow-float transition-opacity duration-quick ease-out;
}

.bar[data-open="true"] {
  @apply pointer-events-auto opacity-100;
}

.quick {
  @apply grid size-8 place-items-center rounded-full border-0 bg-transparent p-0 ink-text-body-lg leading-none;
}

.quick:hover,
.quick[aria-pressed="true"] {
  @apply bg-line;
}

@media (prefers-reduced-motion: reduce) {
  .bar {
    @apply transition-none;
  }
}
</style>
