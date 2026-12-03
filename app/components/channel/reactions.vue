<script lang="ts" setup>
import { SmilePlus } from "@lucide/vue";
import type { ReactionItem } from "~/utils/channel-view";

const { isLocked = false, reactions } = defineProps<{ isLocked?: boolean; reactions: ReactionItem[] }>();
const emit = defineEmits<{ add: [anchor: HTMLElement]; toggle: [reaction: ReactionItem] }>();

const TIP_WIDTH = 196;
const TIP_GAP = 8;
const EDGE = 8;
const ROOM_ABOVE = 150;

const hovered = ref<string>();
const at = ref<Record<string, string>>({});

const aim = (emoji: string, { currentTarget }: Event): void => {
  if (!(currentTarget instanceof HTMLElement)) return;
  const box = currentTarget.getBoundingClientRect();
  const left = Math.min(Math.max(EDGE, box.left + box.width / 2 - TIP_WIDTH / 2), window.innerWidth - TIP_WIDTH - EDGE);
  hovered.value = emoji;
  at.value =
    box.top > ROOM_ABOVE
      ? { left: `${left}px`, bottom: `${window.innerHeight - box.top + TIP_GAP}px` }
      : { left: `${left}px`, top: `${box.bottom + TIP_GAP}px` };
};

const labelOf = ({ code, count, emoji, names, own }: ReactionItem): string =>
  `${code ? `:${code}:` : emoji} ${count}: ${names} reacted${own ? ", click to remove yours" : ", click to add yours"}`;
</script>

<template>
  <div v-if="reactions.length" class="reactions" role="group" aria-label="Reactions">
    <span
      v-for="one in reactions"
      :key="one.emoji"
      class="pill-wrap"
      @focusin="aim(one.emoji, $event)"
      @mouseenter="aim(one.emoji, $event)"
    >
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
      <span class="tip" role="tooltip" :style="hovered === one.emoji ? at : undefined">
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
  @apply inline-flex h-6 items-center gap-1 rounded-full border border-transparent pr-2 pl-1.5 transition-colors duration-instant ease-out;
  background: var(--pill-bg, var(--surface-raised));
}

.pill:disabled {
  @apply cursor-default;
}

.pill[data-own="true"] {
  @apply border-line-strong bg-surface-raised;
}

.emoji {
  @apply text-base leading-none;
}

.count {
  @apply ink-text-caption font-medium text-ink tabular-nums;
}

.pill[data-own="true"] .count {
  @apply font-medium text-ink;
}

.pill[data-gone="true"] .emoji {
  @apply opacity-60 grayscale;
}

.pill[data-gone="true"] .count {
  @apply text-ink-tertiary;
}

@media (hover: hover) and (pointer: fine) {
  .pill:not(:disabled):hover {
    @apply border-line-strong bg-surface;
  }

  .pill[data-own="true"]:hover {
    @apply border-line-strong;
    background: color-mix(in oklch, var(--invert) 20%, var(--surface));
  }
}

.tip {
  @apply pointer-events-none invisible fixed z-40 flex w-49 translate-y-0.5 flex-col items-center gap-2 rounded-xl bg-ink px-3 pt-3 pb-2.75 text-center text-canvas opacity-0 shadow-float transition-[opacity,translate] duration-instant ease-out;
}

.pill-wrap:hover .tip,
.pill-wrap:has(.pill:focus-visible) .tip {
  @apply visible translate-y-0 opacity-100 delay-(--duration-tip-delay);
}

.tip-emoji {
  @apply flex size-11 items-center justify-center rounded-lg bg-surface text-3xl leading-none;
}

.tip-text {
  @apply ink-text-caption leading-snug text-pretty;
}

.tip-text b {
  @apply font-medium;
}

.tip-code {
  color: color-mix(in oklch, var(--canvas) 72%, var(--ink));
}

.add {
  @apply inline-flex h-6 w-8 items-center justify-center rounded-full border border-transparent text-ink-secondary opacity-0 transition-[opacity,background-color,color] duration-instant ease-out;
  background: var(--pill-bg, var(--surface-raised));
}

.reactions:hover .add,
.add:focus-visible {
  @apply opacity-100;
}

@media (hover: hover) and (pointer: fine) {
  .add:hover {
    @apply border-line-strong bg-surface text-ink;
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
