<script lang="ts" setup>
import { ErrorLine } from "@cela/design";

const { depth = 0, text } = defineProps<{ depth?: number; text: string }>();
</script>

<template>
  <ErrorLine class="failure" :data-depth="depth" :text="text" />
</template>

<style scoped>
/* Under a row of the tree, starting where the row's name starts. */
.failure {
  @apply px-2 pt-0.5 pb-1.5;
}

.failure[data-depth="1"] {
  @apply pl-6;
}

.failure[data-depth="2"] {
  @apply pl-10;
}

.failure[data-depth="3"] {
  @apply pl-14;
}
</style>
