<script lang="ts" setup>
import { SquareDashedMousePointer } from "@lucide/vue";
import type { PickedElement } from "~~/shared/types/conversation";

const { element } = defineProps<{ element: PickedElement }>();

const picture = computed(() => (element.picture ? UploadedFiles.srcOf(element.picture) : undefined));
</script>

<template>
  <span class="picked" :data-card="!!picture" :data-tip="element.path">
    <img v-if="picture" alt="" class="picture" :src="picture" />
    <span class="line">
      <UiIcon class="icon" :icon="SquareDashedMousePointer" size="xs" />
      <span class="words" :data-mono="!!element.label">{{ element.label ?? element.text ?? `<${element.tag}>` }}</span>
    </span>
  </span>
</template>

<style scoped>
.picked {
  @apply inline-flex h-5.5 max-w-100 min-w-0 items-center rounded-full border border-border bg-raised px-2 typo-caption leading-none font-semibold text-fg;
}

.picked[data-card="true"] {
  @apply h-auto w-60 max-w-full flex-col items-stretch gap-2 rounded-xl p-2;
}

.picture {
  @apply h-28 w-full rounded-lg border border-border bg-canvas object-contain;
}

.line {
  @apply inline-flex min-w-0 items-center gap-1.25;
}

.icon {
  @apply flex-none text-muted;
}

.words {
  @apply min-w-0 truncate;
}

.words[data-mono="true"] {
  @apply font-mono;
}
</style>
