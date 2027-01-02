<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";

const { canGrow = false, closes } = defineProps<{
  canGrow?: boolean;
  closes?: string;
}>();
const emit = defineEmits<{ close: [] }>();
const actions = defineModel<HTMLElement>("actions");

const artifact = $artifact();
const ticket = $ticket();
const place = useTemplateRef<HTMLElement>("place");

watch(place, (el) => (actions.value = el ?? undefined));
</script>

<template>
  <header class="bar window-head" :data-beside="ticket.hasChat">
    <slot />
    <div ref="place" class="actions" />
    <span class="ends">
      <Tooltip v-if="canGrow" kbd="F" label="Fullscreen">
        <IconButton icon="maximize" label="Fullscreen" @click="artifact.isFull = true" />
      </Tooltip>
      <Tooltip :kbd="closes" label="Close">
        <IconButton icon="x" label="Close" @click="emit('close')" />
      </Tooltip>
    </span>
  </header>
</template>

<style scoped>
.bar {
  @apply @container/face flex h-16 flex-none items-center gap-2 border-b border-b-line pr-3 pl-3.5;
}

.bar[data-beside="true"] {
  @apply h-12 pr-2;
}

.actions {
  @apply flex min-w-min flex-1 items-center justify-end gap-1;
}

.ends {
  @apply flex flex-none items-center gap-0.5;
}
</style>
