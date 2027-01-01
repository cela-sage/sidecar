<script lang="ts" setup>
import { Chip, Tooltip } from "@cela/design";

const { conversation } = defineProps<{ conversation: string }>();

const { attach, holds, tip } = useAttach();

const isHeld = computed(() => holds(conversation));

const press = (): void => {
  if (!isHeld.value) void attach(conversation);
};
</script>

<template>
  <Tooltip :label="isHeld ? 'The terminal below holds this one' : tip">
    <Chip data-region="task-attach" :pressed="isHeld" @click.stop="press">Attach</Chip>
  </Tooltip>
</template>
