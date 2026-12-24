<script lang="ts" setup>
import { Tooltip } from "@cela/design";

const {
  head,
  isMoving = false,
  isQuiet = false,
  isStatic = false,
  label,
  meta,
  metaTip,
  region,
} = defineProps<{
  head: string;
  isMoving?: boolean;
  isQuiet?: boolean;
  isStatic?: boolean;
  label: string;
  meta: string;
  metaTip?: string;
  region: string;
}>();
</script>

<template>
  <section class="board" :aria-label="label" :data-region="region">
    <div class="line">
      <span v-if="isMoving" class="doing" aria-hidden="true" />
      <span class="head" :data-quiet="isStatic || isQuiet">{{ head }}</span>
      <Tooltip :label="metaTip ?? ''" :open="metaTip ? undefined : false">
        <span class="meta">{{ meta }}</span>
      </Tooltip>
      <slot name="action" />
    </div>
    <div v-if="!isStatic" class="items" role="list"><slot /></div>
  </section>
</template>

<style scoped>
.board {
  @apply flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface;
}

.line {
  @apply flex h-8.5 flex-none items-center gap-2 pr-2 pl-3 text-ink;
}

.doing {
  @apply size-2 flex-none rounded-xs bg-invert;
}

.head {
  @apply min-w-0 flex-1 truncate ink-text-small-strong;
}

.head[data-quiet="true"] {
  @apply text-ink-secondary;
}

.meta {
  @apply flex-none ink-text-meta whitespace-nowrap text-ink-secondary tabular-nums;
}

.items {
  @apply flex max-h-66 min-w-0 flex-col gap-0.5 overflow-y-auto px-3 pt-0.5 pb-2;
}
</style>
