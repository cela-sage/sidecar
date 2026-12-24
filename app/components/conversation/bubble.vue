<script lang="ts" setup>
import type { ReactionItem } from "~/types/reaction";

const {
  hasAbove = false,
  hasBelow = false,
  isMarked = false,
  isRich = false,
  reactions = [],
  side,
  spot,
} = defineProps<{
  hasAbove?: boolean;
  hasBelow?: boolean;
  isMarked?: boolean;
  isRich?: boolean;
  reactions?: ReactionItem[];
  side: "mine" | "theirs";
  /** Its name in the chat, which a press on a quote of it scrolls to. */
  spot?: string;
}>();
const emit = defineEmits<{ react: [emoji: string] }>();
</script>

<template>
  <div
    class="bubble"
    :data-above="hasAbove"
    :data-below="hasBelow"
    :data-marked="isMarked"
    :data-reacted="!!reactions.length"
    :data-rich="isRich"
    :data-side="side"
    :data-spot="spot"
  >
    <slot />
    <TransitionGroup class="reactions" name="reaction" tag="span">
      <span v-for="one in reactions" :key="one.emoji" class="reaction">
        <ReactionPill :is-locked="side === 'mine'" :reaction="one" @toggle="emit('react', one.emoji)" />
      </span>
    </TransitionGroup>
    <span v-if="$slots.aside" class="aside"><slot name="aside" /></span>
  </div>
</template>

<style scoped>
.bubble {
  @apply relative box-border flex w-fit max-w-[min(--spacing(140),78%)] min-w-0 flex-col self-start rounded-xl px-4 py-2.25 ink-text-body-lg text-pretty wrap-anywhere [--ink-fill:var(--surface)];
  background: color-mix(in oklab, var(--who, var(--surface-raised)) 20%, var(--surface-raised));
}

.bubble[data-side="mine"] {
  @apply self-end;
  background: color-mix(in srgb, var(--ink) 20%, var(--surface-raised));
}

.bubble[data-rich="true"] {
  @apply max-w-[min(--spacing(170),100%)];
}

.bubble[data-side="theirs"][data-above="true"] {
  @apply rounded-tl-sm;
}

.bubble[data-side="theirs"][data-below="true"] {
  @apply rounded-bl-sm;
}

.bubble[data-side="mine"][data-above="true"] {
  @apply rounded-tr-sm;
}

.bubble[data-side="mine"][data-below="true"] {
  @apply rounded-br-sm;
}

.bubble[data-marked="true"] {
  @apply ring-2 ring-line-strong;
}

/* A reaction sits on the corner away from the side its bubble hangs on, over the edge of the one above. */
.bubble[data-reacted="true"] {
  @apply mt-4.5;
}

.reactions {
  @apply absolute -top-5.5 -right-3 z-1 flex gap-1 [--ink-fill:var(--surface-raised)];
}

.reactions:empty {
  @apply hidden;
}

.bubble[data-side="mine"] .reactions {
  @apply right-auto -left-3;
}

.reaction {
  @apply inline-flex rounded-full bg-surface p-0.5;
}

.reaction-enter-active {
  @apply transition-[opacity,scale] duration-slow ease-out;
}

.reaction-leave-active {
  @apply absolute transition-[opacity,scale] duration-quick ease-out;
}

.reaction-enter-from,
.reaction-leave-to {
  @apply scale-50 opacity-0;
}

.aside {
  @apply absolute top-1 left-full flex h-8.5 items-center gap-0.5 pl-2 whitespace-nowrap opacity-0 transition-opacity duration-instant ease-out;
}

.bubble[data-side="mine"] .aside {
  @apply right-full left-auto pr-2 pl-0;
}

.bubble:is(:hover, :focus-within) > .aside,
.aside:has([aria-expanded="true"]) {
  @apply opacity-100;
}

.bubble[data-rich="true"] > .aside {
  @apply top-auto bottom-full left-0 rounded-full bg-surface-raised px-0.5 ring-2 ring-surface;
}

@container conversation (max-width: 36rem) {
  .bubble {
    @apply max-w-[86%];
  }

  .bubble > .aside {
    @apply top-auto bottom-full left-0 rounded-full bg-surface-raised px-0.5 ring-2 ring-surface;
  }

  .bubble[data-side="mine"] > .aside {
    @apply right-0 left-auto px-0.5;
  }
}
</style>
