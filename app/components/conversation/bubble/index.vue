<script lang="ts" setup>
import { Bubble, Icon, Tooltip, type IconName } from "@cela/design";

export type BubbleTick = "read" | "sent";

const {
  at,
  isFull = false,
  tick,
  tip = "",
  wide = false,
} = defineProps<{ at?: number | string; isFull?: boolean; tick?: BubbleTick; tip?: string; wide?: boolean }>();

const TICKS: Record<BubbleTick, { icon: IconName; label: string }> = {
  read: { icon: "checks", label: "Read" },
  sent: { icon: "check", label: "Sent" },
};

const isInside = useBubbleNest();
</script>

<template>
  <div v-if="isInside" class="part" data-inside="true"><slot /></div>
  <Bubble v-else class="bubble" :data-full="isFull" :data-stamped="!!at" :data-ticked="!!tick" :wide="wide">
    <slot />
    <span v-if="at" class="stamp">
      <Tooltip :label="tip" :open="tip ? undefined : false">
        <time>{{ When.clock(at) }}</time>
      </Tooltip>
      <Icon
        v-if="tick"
        :aria-label="TICKS[tick].label"
        class="tick"
        :data-tick="tick"
        :name="TICKS[tick].icon"
        :size="14"
      />
    </span>
    <template v-if="$slots.aside" #aside><slot name="aside" /></template>
  </Bubble>
</template>

<style scoped>
.bubble {
  --bleed: --spacing(2);
}

/* A bubble is as wide as what it holds, so what scrolls in one asks for its own width before it scrolls. */
.bubble :deep(:is(.ink-table__scroll, .scroller)) {
  @apply contain-none;
}

.bubble[data-stamped="true"] {
  --stamp-width: --spacing(9.5);
  --stamp-line: --spacing(3.5);
  @apply min-w-[calc(var(--stamp-width)+--spacing(8))];
}

.bubble[data-full="true"] {
  @apply w-full;
}

.bubble[data-ticked="true"] {
  --stamp-width: --spacing(14);
}

.stamp {
  @apply absolute right-3 bottom-1.25 flex items-center gap-1 ink-text-caption whitespace-nowrap tabular-nums;
  color: color-mix(in srgb, var(--ink) 72%, transparent);
}

.tick[data-tick="read"] {
  color: var(--ink-who, inherit);
}

:where(.part) {
  @apply relative flex max-w-full min-w-0 flex-col;
}

div.part {
  @apply p-0;
}
</style>
