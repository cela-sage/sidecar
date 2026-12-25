<script lang="ts" setup>
import { Button, Icon, Tooltip } from "@cela/design";

const { question } = defineProps<{ question: string }>();
const emit = defineEmits<{ undo: [] }>();

const undoButton = useTemplateRef<{ $el: HTMLElement }>("undoButton");

const onKey = (event: KeyboardEvent): void => {
  event.stopPropagation();
  if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "z") return;
  event.preventDefault();
  emit("undo");
};

defineExpose({ focus: () => undoButton.value?.$el.focus({ preventScroll: true }) });
</script>

<template>
  <div class="resolved" data-region="side-question" data-state="resolved" role="status" @keydown="onKey">
    <Icon class="tick" name="check" :size="12" />
    <span class="title">Resolved</span>
    <span class="question">{{ question }}</span>
    <Tooltip kbd="⌘Z" label="Undo">
      <Button ref="undoButton" size="sm" variant="ghost" @click="emit('undo')">Undo</Button>
    </Tooltip>
  </div>
</template>

<style scoped>
.resolved {
  @apply flex h-11 w-full items-center gap-2 rounded-lg border border-line bg-surface py-0 pr-2 pl-3 font-sans text-ink;
}

.tick {
  @apply flex-none text-success;
}

.title {
  @apply flex-none ink-text-small font-medium;
}

.question {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}
</style>
