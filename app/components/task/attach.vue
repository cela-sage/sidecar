<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";

const { conversation } = defineProps<{ conversation: string }>();

const terminal = $terminal();

const isHeld = computed(() => terminal.holds(conversation));
const tip = computed(() => {
  if (isHeld.value) return "Your terminal holds this one";
  if (terminal.state.following) return "Attach in your terminal, and the follower detaches the current one first";
  return "Copies the claude attach line, since sidecar terminal isn't following";
});

const press = (): void => {
  if (!isHeld.value) void terminal.attach(conversation);
};
</script>

<template>
  <Tooltip :label="tip">
    <Button
      class="attach"
      data-region="task-attach"
      :aria-pressed="isHeld"
      :disabled="terminal.switching === conversation"
      size="sm"
      variant="secondary"
      @click.stop="press"
      >Attach</Button
    >
  </Tooltip>
</template>

<style scoped>
.attach {
  @apply flex-none text-ink-secondary;
}

.attach[aria-pressed="true"] {
  @apply cursor-default border-line-strong bg-surface-raised text-ink;
}
</style>
