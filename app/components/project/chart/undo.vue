<script lang="ts" setup>
import { Button, Icon } from "@cela/design";
import type { ChartUndo } from "~/composables/project";

const { undo } = defineProps<{ undo?: ChartUndo }>();
const emit = defineEmits<{ undo: [] }>();
</script>

<template>
  <Transition name="undo">
    <div
      v-if="undo"
      :key="undo.label"
      class="undo"
      :data-row="undo.isRow"
      :style="{ '--x': `${undo.x}px`, '--y': `${undo.y}px` }"
    >
      <Button kbd="⌘Z" size="sm" :aria-label="`Bring ${undo.label} back`" @click="emit('undo')"
        ><Icon name="undo" />Undo</Button
      >
    </div>
  </Transition>
</template>

<style scoped>
.undo {
  @apply absolute top-0 left-0 z-2 translate-x-(--x) translate-y-(--y);
}

.undo > :deep(button) {
  @apply bg-surface-raised ring-4 ring-surface;
}

.undo[data-row="false"] > :deep(button) {
  @apply -translate-1/2;
}

.undo-enter-active {
  @apply transition-opacity delay-350 duration-quick ease-out;
}

.undo-leave-active {
  @apply transition-opacity duration-instant ease-out;
}

.undo-enter-from,
.undo-leave-to {
  @apply opacity-0;
}
</style>
