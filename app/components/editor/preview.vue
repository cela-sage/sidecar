<script lang="ts" setup>
import { useElementSize } from "@vueuse/core";

const { line, top, value, variant } = defineProps<{
  line: string;
  top: number;
  value?: string;
  variant: "catalog" | "turn";
}>();

const MARGIN = 8;

const box = useTemplateRef<HTMLElement>("box");
const { height, width } = useElementSize(box, undefined, { box: "border-box" });
const placed = ref(0);
const side = ref<"left" | "right">("right");

watchEffect(() => {
  const frame = box.value?.offsetParent?.getBoundingClientRect();
  if (!frame) return;
  placed.value = Math.max(MARGIN - frame.top, Math.min(top, innerHeight - MARGIN - frame.top - height.value));
  side.value = frame.right + MARGIN + width.value > innerWidth - MARGIN ? "left" : "right";
});
</script>

<template>
  <div
    ref="box"
    class="preview"
    :data-side="side"
    :data-variant="variant"
    role="tooltip"
    :style="{ '--row-top': `${placed}px` }"
  >
    <div v-if="value" class="drawn"><Prose :value="value" /></div>
    <p class="line">{{ line }}</p>
  </div>
</template>

<style scoped>
.preview {
  @apply pointer-events-none absolute top-(--row-top) left-[calc(100%+var(--space-2))] flex flex-col rounded-md border border-line bg-surface-raised shadow-float transition-opacity duration-instant ease-out motion-reduce:transition-none starting:opacity-0;
}

.preview[data-side="left"] {
  @apply right-[calc(100%+var(--space-2))] left-auto;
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
