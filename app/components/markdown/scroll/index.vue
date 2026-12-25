<script lang="ts" setup>
import { useScrollEdge } from "@cela/design";

const scroller = useTemplateRef<HTMLElement>("scroller");
const { end, start } = useScrollEdge(scroller, "x");
</script>

<!-- It sits inside a pre, so its tags leave no space between them, which the pre would show as a blank line. -->
<template>
  <span class="ink-scroll-edge-x side" :data-edge-end="end" :data-edge-start="start">
    <span ref="scroller" class="scroller"><slot /></span>
  </span>
</template>

<style scoped>
.side {
  @apply block min-w-0;
}

.scroller {
  @apply block overflow-x-auto [contain:inline-size];
}
</style>
