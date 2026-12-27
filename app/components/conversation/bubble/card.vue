<script lang="ts" setup>
import type { ChatFrame } from "~/composables/conversation/bubble/frame";
import type { Cast } from "~/utils/channel/cast";

const { above, cast, conversation, frame, turn, value } = defineProps<{
  above: string;
  cast: Cast;
  conversation: string;
  frame: ChatFrame;
  turn?: string;
  value: string;
}>();

provideChatFrame(computed(() => frame));
</script>

<template>
  <MarkdownMessage :above="above" :cast="cast" class="card" :conversation="conversation" :turn="turn" :value="value" />
</template>

<style scoped>
.card {
  @apply w-full;
}

.card :deep(.raw) {
  @apply hidden;
}
</style>
