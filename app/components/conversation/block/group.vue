<script lang="ts" setup>
import { Message, Trace } from "@cela/design";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";

const { conversation, isLive, results, turns } = defineProps<{
  conversation: string;
  isLive: boolean;
  results: Map<string, ConversationTurn>;
  turns: ConversationTurn[];
}>();

const isOpen = ref(false);

const summary = computed(() => ToolGroup.summaryOf(turns));
const items = computed(() => ToolGroup.itemsOf(turns));
</script>

<template>
  <Trace v-model:open="isOpen" class="group" :data-running="isLive" :summary="summary">
    <div v-if="isOpen" class="items">
      <template v-for="item in items" :key="item.key">
        <ConversationBlockTools v-if="item.kind === 'tools'" :is-busy="isLive" :results="results" :turns="item.turns" />
        <MarkdownMessage
          v-else-if="item.kind === 'said'"
          can-run
          class="said"
          :conversation="conversation"
          :turn="item.turn.id"
          :value="item.turn.text"
        />
        <ConversationBlockReport v-else-if="item.turn.out" :label="item.turn.text" :report="item.turn.out" />
        <Message v-else from="event">{{ item.turn.text }}</Message>
      </template>
    </div>
  </Trace>
</template>

<style scoped>
.group[data-running="true"] :deep(.ink-status__dot) {
  @apply breathe;
}

.items {
  @apply flex flex-col gap-1.5;
}

.said {
  @apply ink-text-small text-ink-secondary;
}
</style>
