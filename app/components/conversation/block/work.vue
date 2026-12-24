<script lang="ts" setup>
import { Message } from "@cela/design";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";

const { conversation, isLive, results, turns } = defineProps<{
  conversation: string;
  isLive: boolean;
  results: Map<string, ConversationTurn>;
  turns: ConversationTurn[];
}>();

const items = computed(() => ToolGroup.itemsOf(turns));
</script>

<template>
  <div class="work">
    <template v-for="item in items" :key="item.key">
      <ConversationBlockTools v-if="item.kind === 'tools'" :is-busy="isLive" :results="results" :turns="item.turns" />
      <MarkdownMessage
        v-else-if="item.kind === 'said'"
        can-run
        class="said"
        :data-kind="item.turn.kind"
        :conversation="conversation"
        :turn="item.turn.id"
        :value="item.turn.isWriting ? Written.soFar(item.turn.text) : item.turn.text"
      />
      <ConversationBlockReport v-else-if="item.turn.out" :label="item.turn.text" :report="item.turn.out" />
      <Message v-else from="event">{{ item.turn.text }}</Message>
    </template>
  </div>
</template>

<style scoped>
.work {
  @apply flex w-full min-w-0 flex-col gap-1.5;
}

.said {
  @apply ink-text-small text-ink-secondary;
}

.said[data-kind="thinking"] {
  @apply text-ink-tertiary;
}
</style>
