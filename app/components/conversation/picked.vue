<script lang="ts" setup>
import { SquareDashedMousePointer } from "@lucide/vue";
import type { PickedElement } from "~~/shared/types/conversation";

const { element } = defineProps<{ element: PickedElement }>();
</script>

<template>
  <span class="picked" :data-tip="element.path">
    <UiIcon class="icon" :icon="SquareDashedMousePointer" size="xs" />
    <span class="words">{{ element.text ?? `<${element.tag}>` }}</span>
  </span>
</template>

<style scoped>
.picked {
  @apply inline-flex h-5.5 max-w-100 min-w-0 items-center gap-1.25 rounded-full border border-border bg-raised px-2 typo-caption leading-none font-semibold text-fg;
}

.icon {
  @apply flex-none text-muted;
}

.words {
  @apply min-w-0 truncate;
}
</style>
