<script lang="ts" setup>
import { SmilePlus } from "@lucide/vue";
import type { ReactionItem } from "~/utils/channel-view";

const { isLocked = false, reactions } = defineProps<{ isLocked?: boolean; reactions: ReactionItem[] }>();
const emit = defineEmits<{ add: [anchor: HTMLElement]; toggle: [reaction: ReactionItem] }>();

const labelOf = ({ code, count, emoji, names, own }: ReactionItem): string =>
  `${code ? `:${code}:` : emoji} ${count}: ${names} reacted${own ? ", click to remove yours" : ", click to add yours"}`;
</script>

<template>
  <div v-if="reactions.length" class="reactions" role="group" aria-label="Reactions">
    <span v-for="one in reactions" :key="one.emoji" class="pill-wrap">
      <button
        class="pill focusable"
        :aria-label="labelOf(one)"
        :aria-pressed="one.own"
        :data-gone="one.gone"
        :data-own="one.own"
        :disabled="isLocked"
        type="button"
        @click="emit('toggle', one)"
      >
        <span class="emoji">{{ one.emoji }}</span>
        <span class="count">{{ one.count }}</span>
      </button>
      <span class="tip" role="tooltip">
        <span class="tip-emoji">{{ one.emoji }}</span>
        <span class="tip-text"
          ><b>{{ one.names }}</b
          >{{ one.own ? " (click to remove)" : "" }} reacted<template v-if="one.code">
            with <span class="tip-code">:{{ one.code }}:</span></template
          ></span
        >
      </span>
    </span>
    <button
      v-if="!isLocked"
      class="add focusable"
      data-tip="Add reaction"
      data-tip-align="center"
      data-tip-side="top"
      aria-label="Add reaction"
      type="button"
      @click="emit('add', $event.currentTarget as HTMLElement)"
    >
      <UiIcon :icon="SmilePlus" size="xs" />
    </button>
  </div>
</template>

<style scoped>
.reactions {
  @apply mt-1 flex flex-wrap items-center gap-1;
}

.pill-wrap {
  @apply relative inline-flex;
}

.pill {
  @apply inline-flex h-6 items-center gap-1 rounded-full border border-transparent pr-2 pl-1.5 transition-colors duration-(--duration-press) ease-out;
  background: var(--pill-bg, var(--sunken));
}

.pill:disabled {
  @apply cursor-default;
}

.pill[data-own="true"] {
  @apply border-primary bg-primary-soft;
}

.emoji {
  @apply text-base leading-none;
}

.count {
  @apply typo-caption font-medium text-fg tabular-nums;
}

.pill[data-own="true"] .count {
  @apply font-bold text-primary-deep;
}

.pill[data-gone="true"] .emoji {
  @apply opacity-60 grayscale;
}

.pill[data-gone="true"] .count {
  @apply text-subtle;
}

@media (hover: hover) and (pointer: fine) {
  .pill:not(:disabled):hover {
    @apply border-border-strong bg-raised;
  }

  .pill[data-own="true"]:hover {
    @apply border-primary;
    background: color-mix(in oklch, var(--primary) 20%, var(--raised));
  }
}

.tip {
  @apply pointer-events-none invisible absolute bottom-full left-1/2 z-40 mb-2 flex w-49 -translate-x-1/2 translate-y-0.5 flex-col items-center gap-2 rounded-xl bg-fg px-3 pt-3 pb-2.75 text-center text-canvas opacity-0 shadow-lg transition-[opacity,translate] duration-(--duration-press) ease-out;
}

.pill-wrap:hover .tip,
.pill-wrap:has(.pill:focus-visible) .tip {
  @apply visible translate-y-0 opacity-100 delay-(--duration-tip-delay);
}

.tip-emoji {
  @apply flex size-11 items-center justify-center rounded-lg bg-raised text-3xl leading-none;
}

.tip-text {
  @apply typo-caption leading-snug text-pretty;
}

.tip-text b {
  @apply font-bold;
}

.tip-code {
  color: color-mix(in oklch, var(--canvas) 72%, var(--ink));
}

.add {
  @apply inline-flex h-6 w-8 items-center justify-center rounded-full border border-transparent text-muted opacity-0 transition-[opacity,background-color,color] duration-(--duration-press) ease-out;
  background: var(--pill-bg, var(--sunken));
}

.reactions:hover .add,
.add:focus-visible {
  @apply opacity-100;
}

@media (hover: hover) and (pointer: fine) {
  .add:hover {
    @apply border-border-strong bg-raised text-fg;
  }
}

@media (prefers-reduced-motion: reduce) {
  .pill,
  .tip,
  .add {
    @apply transition-none;
  }
}
</style>
