<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";

const { conversation } = defineProps<{ conversation: string }>();

const { attach, holds, tip } = useAttach();

const isHeld = computed(() => holds(conversation));

const press = (): void => {
  if (!isHeld.value) void attach(conversation);
};
</script>

<template>
  <Tooltip :label="isHeld ? 'The terminal below holds this one' : tip">
    <Button
      class="attach"
      data-region="task-attach"
      :aria-pressed="isHeld"
      size="sm"
      variant="secondary"
      @click.stop="press"
    >
      Attach
    </Button>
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
