<script lang="ts">
import { Tooltip } from "@cela/design";
import type { InjectionKey } from "vue";
import type { LineSpan } from "~/utils/monaco/notes";

export const revealLines: InjectionKey<(lines: LineSpan) => void> = Symbol("reveal-lines");
</script>

<script lang="ts" setup>
const { from, to } = defineProps<{ from: number; to: number }>();

const reveal = inject(revealLines, undefined);
</script>

<template>
  <Tooltip :label="`Show ${from === to ? `line ${from}` : `lines ${from}-${to}`}`">
    <button class="line-ref focusable" type="button" @click="reveal?.([from, to])">
      <slot />
    </button>
  </Tooltip>
</template>

<style scoped>
.line-ref {
  @apply cursor-pointer rounded-full border-0 bg-surface-raised px-1.5 py-px ink-text-meta whitespace-nowrap text-ink;
}
</style>
