<script lang="ts" setup>
import { Trace } from "@cela/design";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";

const { conversation, isLive, results, turns } = defineProps<{
  conversation: string;
  isLive: boolean;
  results: Map<string, ConversationTurn>;
  turns: ConversationTurn[];
}>();

const isOpen = ref(false);

const summary = computed(() => ToolGroup.summaryOf(turns));
</script>

<template>
  <Trace v-model:open="isOpen" class="group" :data-running="isLive" :summary="summary">
    <ConversationBlockWork
      v-if="isOpen"
      :conversation="conversation"
      :is-live="isLive"
      :results="results"
      :turns="turns"
    />
  </Trace>
</template>

<style scoped>
.group[data-running="true"] :deep(.ink-status__dot) {
  @apply ink-breathe;
}
</style>
