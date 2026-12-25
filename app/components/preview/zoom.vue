<script lang="ts" setup>
import { Button, IconButton, Tooltip } from "@cela/design";
import { Zoom } from "~~/shared/utils/zoom";

const zoom = defineModel<number>({ required: true });
</script>

<template>
  <span class="zoom" data-region="preview-zoom" role="group" aria-label="Zoom">
    <Tooltip label="Zoom out">
      <IconButton
        icon="minus"
        label="Zoom out"
        :disabled="Zoom.step(zoom, -1) === zoom"
        size="sm"
        @click="zoom = Zoom.step(zoom, -1)"
      />
    </Tooltip>
    <Tooltip label="Back to fit">
      <Button class="level" size="sm" variant="ghost" @click="zoom = 1">{{ Math.round(zoom * 100) }}%</Button>
    </Tooltip>
    <Tooltip label="Zoom in">
      <IconButton
        icon="plus"
        label="Zoom in"
        :disabled="Zoom.step(zoom, 1) === zoom"
        size="sm"
        @click="zoom = Zoom.step(zoom, 1)"
      />
    </Tooltip>
  </span>
</template>

<style scoped>
.zoom {
  @apply decision-pill flex-none;
}

.level {
  @apply h-5 min-w-11 px-1 font-mono tabular-nums;
}
</style>
