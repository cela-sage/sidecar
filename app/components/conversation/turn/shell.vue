<script lang="ts" setup>
import { ChevronDown, ChevronUp } from "@lucide/vue";

const {
  head,
  isFolded,
  isMoving = false,
  isQuiet = false,
  isStatic = false,
  label,
  meta,
  metaTip,
  region,
} = defineProps<{
  head: string;
  isFolded: boolean;
  isMoving?: boolean;
  isQuiet?: boolean;
  isStatic?: boolean;
  label: string;
  meta: string;
  metaTip?: string;
  region: string;
}>();
const emit = defineEmits<{ fold: [] }>();
</script>

<template>
  <section class="board" :aria-label="label" :data-region="region">
    <div v-if="isStatic" class="line" :aria-label="head">
      <span class="head" data-quiet="true">{{ head }}</span>
      <span class="meta">{{ meta }}</span>
      <slot name="action" />
    </div>
    <button
      v-else
      class="line toggle plain-button focusable"
      type="button"
      :aria-expanded="!isFolded"
      :data-tip="isFolded ? 'Opens the board' : 'Folds the board'"
      @click="emit('fold')"
    >
      <span v-if="isMoving" class="doing" aria-hidden="true" />
      <span class="head" :class="{ shimmer: isMoving }" :data-quiet="isQuiet">{{ head }}</span>
      <span class="meta" :data-tip="metaTip">{{ meta }}</span>
      <UiIcon class="chevron" :icon="isFolded ? ChevronUp : ChevronDown" size="xs" />
    </button>
    <Transition name="unfold">
      <div v-if="!isFolded && !isStatic" class="body">
        <div class="items" role="list"><slot /></div>
      </div>
    </Transition>
  </section>
</template>

<style scoped>
.board {
  @apply flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface;
}

.line {
  @apply flex h-8.5 flex-none items-center gap-2 pr-2 pl-3 text-ink;
}

.toggle {
  @apply w-full border-0 bg-transparent text-left;
}

@media (hover: hover) and (pointer: fine) {
  .toggle:hover {
    @apply bg-surface-raised;
  }
}

.doing {
  @apply size-2 flex-none rounded-xs bg-invert;
}

.head {
  @apply min-w-0 flex-1 overflow-hidden ink-text-small font-medium whitespace-nowrap;
  mask-image: linear-gradient(to right, black calc(100% - 16px), transparent);
}

.head[data-quiet="true"] {
  @apply text-ink-secondary;
}

.meta {
  @apply flex-none ink-text-meta whitespace-nowrap text-ink-secondary tabular-nums;
}

.chevron {
  @apply flex-none text-ink-secondary;
}

.body {
  @apply flex min-w-0 flex-col px-3 pt-0.5 pb-2;
}

.items {
  @apply -ml-1.5 flex max-h-66 min-w-0 flex-col gap-0.5 overflow-y-auto pl-1.5;
}

.unfold-enter-active,
.unfold-leave-active {
  transition:
    opacity var(--duration-base) var(--ease-out),
    transform var(--duration-base) var(--ease-out);
}

.unfold-enter-from,
.unfold-leave-to {
  @apply -translate-y-1 opacity-0;
}

@media (prefers-reduced-motion: reduce) {
  .unfold-enter-active,
  .unfold-leave-active {
    transition: none;
  }
}
</style>
