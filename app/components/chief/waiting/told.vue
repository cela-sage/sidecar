<script lang="ts" setup>
import { Button, Icon } from "@cela/design";
import type { Told } from "~/stores/notice/waiting";

const { told } = defineProps<{ told: Told }>();
const emit = defineEmits<{ undo: [] }>();
</script>

<template>
  <p class="told" role="status">
    <ChiefWaitingFace :card="told.card" class="face" :size="28" />
    <Icon v-if="told.phase !== 'late'" class="check" name="check" :size="16" />
    <span class="line">{{ told.line }}</span>
    <Button v-if="told.phase === 'held'" class="undo" size="sm" variant="ghost" @click="emit('undo')">Undo</Button>
  </p>
</template>

<style scoped>
.told {
  @apply m-0 box-border flex min-h-14 min-w-0 items-center gap-2 px-3 py-2 ink-text-body text-ink-secondary;
}

.face {
  @apply mr-1 flex-none;
}

.line {
  @apply truncate;
}

.check {
  @apply flex-none;
}

.undo {
  @apply ml-auto flex-none;
}
</style>
