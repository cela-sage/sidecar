<script lang="ts" setup>
const {
  hasAbove = false,
  hasBelow = false,
  isRich = false,
  side,
} = defineProps<{
  hasAbove?: boolean;
  hasBelow?: boolean;
  isRich?: boolean;
  side: "mine" | "theirs";
}>();
</script>

<template>
  <div class="bubble" :data-above="hasAbove" :data-below="hasBelow" :data-rich="isRich" :data-side="side">
    <slot />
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
  @apply top-auto bottom-full left-0 pl-0;
}

@container conversation (max-width: 36rem) {
  .bubble {
    @apply max-w-[86%];
  }

  .bubble > .aside {
    @apply top-auto bottom-full left-0 pl-0;
  }

  .bubble[data-side="mine"] > .aside {
    @apply right-0 left-auto pr-0;
  }
}
</style>
