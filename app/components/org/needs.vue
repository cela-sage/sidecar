<script lang="ts" setup>
import { Badge, Tooltip } from "@cela/design";

const { count } = defineProps<{ count: number }>();

const door = $door();
const label = computed(() => (count === 1 ? "1 needs you" : `${count} need you`));
</script>

<template>
  <Tooltip :label="label">
    <button class="needs plain-button focusable" type="button" :aria-label="label" @click.stop="door.isOpen = true">
      <Badge>{{ count }}</Badge>
    </button>
  </Tooltip>
</template>

<style scoped>
.needs {
  @apply grid flex-none place-items-center rounded-full border-0 bg-transparent p-0;
}

@container side (max-width: 9rem) {
  .needs {
    @apply absolute top-1 right-1.5;
  }
}
</style>
