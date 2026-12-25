<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import { useContextFill } from "~/composables/conversation/context";

const NEAR = 90;

const { conversation } = defineProps<{ conversation: string }>();
const isOpen = defineModel<boolean>("open", { default: false });

const fill = useContextFill(() => conversation);

const percent = computed(() => Math.min(fill.value?.percent ?? 0, 100));
// Sidecar compacts at its own line, so near that line the words name it instead of a percent of the window.
const warning = computed(() => {
  const line = fill.value?.line;
  if (line) return line.percent >= NEAR ? `Compacts at ${Count.whole(line.tokens)}` : undefined;
  if (percent.value >= 100) return "Context is full";
  return percent.value >= NEAR ? `Context ${percent.value}% full` : undefined;
});
</script>

<template>
  <Tooltip v-if="fill" :label="`Context ${percent}% full`" :open="isOpen || warning ? false : undefined">
    <button
      :aria-expanded="isOpen"
      :aria-label="`Context usage, ${percent}% full`"
      class="ring-button plain-button focusable"
      data-region="context-ring"
      type="button"
      @click="isOpen = !isOpen"
    >
      <span v-if="warning" class="warning">{{ warning }}</span>
      <svg aria-hidden="true" class="dial" viewBox="0 0 16 16">
        <circle class="track" cx="8" cy="8" r="6" />
        <circle class="arc" cx="8" cy="8" pathLength="100" r="6" :stroke-dasharray="`${percent} 100`" />
      </svg>
    </button>
  </Tooltip>
</template>

<style scoped>
.ring-button {
  @apply flex h-7 min-w-7 flex-none items-center justify-center gap-1.5 rounded-md border-0 bg-transparent px-1.5 text-ink-secondary transition-colors duration-quick ease-out;
}

.ring-button:hover,
.ring-button[aria-expanded="true"] {
  @apply bg-surface-raised text-ink;
}

.warning {
  @apply ink-text-small;
}

.dial {
  @apply size-4 -rotate-90 fill-none stroke-2;
}

.track {
  @apply stroke-line-strong/50;
}

.arc {
  @apply stroke-current transition-[stroke-dasharray] duration-slow ease-out;
}

.ring-button:hover .track,
.ring-button[aria-expanded="true"] .track {
  @apply stroke-line-strong;
}
</style>
