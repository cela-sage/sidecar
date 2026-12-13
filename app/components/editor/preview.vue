<script lang="ts" setup>
import { useElementSize } from "@vueuse/core";

const { line, room, top, value, variant } = defineProps<{
  line: string;
  room: number;
  top: number;
  value?: string;
  variant: "catalog" | "turn";
}>();

const box = useTemplateRef<HTMLElement>("box");
const { height } = useElementSize(box, undefined, { box: "border-box" });

const placed = computed(() => Math.max(0, Math.min(top, room - height.value)));
</script>

<template>
  <div ref="box" class="preview" :data-variant="variant" role="tooltip" :style="{ '--row-top': `${placed}px` }">
    <div v-if="value" class="drawn"><Prose :value="value" /></div>
    <p class="line">{{ line }}</p>
  </div>
</template>

<style scoped>
.preview {
  @apply pointer-events-none absolute top-(--row-top) left-[calc(100%+var(--space-2))] flex flex-col rounded-md border border-line bg-surface-raised shadow-float transition-opacity duration-instant ease-out motion-reduce:transition-none starting:opacity-0;
}

.preview[data-variant="catalog"] {
  @apply w-66 gap-2.5 p-2.5;
}

.preview[data-variant="turn"] {
  @apply w-75 gap-2 px-3.5 py-3;
}

.preview[data-variant="catalog"] .drawn {
  @apply rounded-md bg-canvas p-2.5;
  --ink-fill: var(--surface-raised);
}

.line {
  @apply m-0 ink-text-caption text-ink-secondary;
}

.preview[data-variant="catalog"] .line {
  @apply px-1 pb-0.5;
}
</style>
