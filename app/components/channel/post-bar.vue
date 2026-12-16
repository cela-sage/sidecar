<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import type { ReactionItem } from "~/utils/channel-view";

const QUICK = [
  { emoji: "✅", code: "white_check_mark" },
  { emoji: "👀", code: "eyes" },
  { emoji: "👍", code: "+1" },
];

const {
  canReply,
  hasMore = true,
  isPicking,
  reactions,
} = defineProps<{
  canReply: boolean;
  hasMore?: boolean;
  isPicking: boolean;
  reactions: ReactionItem[];
}>();
const emit = defineEmits<{
  add: [anchor: HTMLElement];
  quick: [emoji: string];
  reply: [];
}>();

const isMoreOpen = defineModel<boolean>("moreOpen", { default: false });

const barOf = ({ currentTarget }: Event): HTMLElement => {
  if (!(currentTarget instanceof HTMLElement)) throw new TypeError("A bar action fires from its own button");
  return currentTarget.closest<HTMLElement>("[role=toolbar]") ?? currentTarget;
};

const isOwn = (emoji: string): boolean => !!reactions.find((one) => one.emoji === emoji)?.own;
</script>

<template>
  <div class="bar" role="toolbar" aria-label="Message actions" :data-open="isPicking || isMoreOpen">
    <Tooltip v-for="one in QUICK" :key="one.emoji" :label="`React with :${one.code}:`">
      <button
        class="action focusable"
        :aria-label="`React with :${one.code}:`"
        :aria-pressed="isOwn(one.emoji)"
        type="button"
        @click="emit('quick', one.emoji)"
      >
        <span class="quick">{{ one.emoji }}</span>
      </button>
    </Tooltip>
    <span class="sep" aria-hidden="true" />
    <Tooltip label="Add reaction"
      ><IconButton
        :aria-expanded="isPicking"
        icon="plus"
        label="Add reaction"
        :pressed="isPicking"
        size="sm"
        @click="emit('add', barOf($event))"
    /></Tooltip>
    <Tooltip v-if="canReply" label="Reply in thread"
      ><IconButton icon="messageText" label="Reply in thread" size="sm" @click="emit('reply')"
    /></Tooltip>
    <Popover v-if="hasMore" v-model:open="isMoreOpen" align="end" placement="bottom" width="w-63">
      <template #trigger>
        <Tooltip label="More actions"
          ><IconButton
            aria-haspopup="menu"
            :aria-expanded="isMoreOpen"
            icon="moreVertical"
            label="More actions"
            :pressed="isMoreOpen"
            size="sm"
        /></Tooltip>
      </template>
      <template #default="{ close }">
        <slot name="more" :close="close" />
      </template>
    </Popover>
  </div>
</template>

<style scoped>
.bar {
  @apply absolute -top-4 right-3 z-10 inline-flex h-9 items-center gap-0.5 rounded-full bg-surface-raised p-0.5 opacity-0 shadow-float transition-opacity duration-quick ease-out;
  pointer-events: none;
}

.bar[data-open="true"] {
  @apply opacity-100;
  pointer-events: auto;
}

.action {
  @apply inline-flex size-8 items-center justify-center rounded-full border-0 bg-transparent p-0 text-ink-secondary;
}

.quick {
  @apply text-lg leading-none;
}

.action[aria-pressed="true"] {
  @apply bg-line;
}

.sep {
  @apply mx-0.75 h-5 w-px flex-none bg-line;
}

@media (hover: hover) and (pointer: fine) {
  .action:hover {
    @apply bg-line text-ink;
  }
}

@media (prefers-reduced-motion: reduce) {
  .bar {
    @apply transition-none;
  }
}
</style>
