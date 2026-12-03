<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import type { PickedElement } from "~~/shared/types/conversation";

const { element } = defineProps<{ element: PickedElement }>();

const picture = computed(() => (element.picture ? UploadedFiles.srcOf(element.picture) : undefined));
</script>

<template>
  <Tooltip :label="element.path ?? ''" :open="element.path ? undefined : false">
    <span class="picked" :data-card="!!picture">
      <img v-if="picture" alt="" class="picture" :src="picture" />
      <span class="line">
        <Icon class="icon" name="selectArea" :size="12" />
        <span class="words" :data-mono="!!element.label">{{
          element.label ?? element.text ?? `<${element.tag}>`
        }}</span>
      </span>
    </span>
  </Tooltip>
</template>

<style scoped>
.picked {
  @apply inline-flex h-5.5 max-w-100 min-w-0 items-center rounded-full border border-line bg-surface px-2 ink-text-caption leading-none font-medium text-ink;
}

.picked[data-card="true"] {
  @apply h-auto w-60 max-w-full flex-col items-stretch gap-2 rounded-lg p-2;
}

.picture {
  @apply h-28 w-full rounded-md border border-line bg-canvas object-contain;
}

.line {
  @apply inline-flex min-w-0 items-center gap-1.25;
}

.icon {
  @apply flex-none text-ink-secondary;
}

.words {
  @apply min-w-0 truncate;
}

.words[data-mono="true"] {
  @apply font-mono;
}
</style>
