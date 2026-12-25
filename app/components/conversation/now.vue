<script lang="ts" setup>
import { AgentAvatar, Bubble, Icon, Tooltip, type Agent } from "@cela/design";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";

const {
  agent,
  conversation,
  isArriving = false,
  line,
  results,
  tip = "",
  turns = [],
} = defineProps<{
  agent?: Agent;
  conversation: string;
  isArriving?: boolean;
  line: string;
  results: Map<string, ConversationTurn>;
  tip?: string;
  turns?: ConversationTurn[];
}>();

const isOpen = defineModel<boolean>("open", { default: false });
const canOpen = computed(() => turns.length > 0);
</script>

<template>
  <Bubble class="now" :arriving="isArriving" :data-open="isOpen && canOpen" side="theirs" :wide="isOpen && canOpen">
    <ConversationBlockWork
      v-if="isOpen && canOpen"
      class="work"
      :conversation="conversation"
      is-live
      :results="results"
      :turns="turns"
    />
    <Tooltip :label="tip" :open="tip ? undefined : false">
      <button
        class="line plain-button focusable"
        :aria-expanded="canOpen ? isOpen : undefined"
        :disabled="!canOpen"
        type="button"
        @click="isOpen = !isOpen"
      >
        <AgentAvatar v-if="agent" :size="24" v-bind="agent" />
        <span class="words" role="status">{{ line }}</span>
        <Icon v-if="canOpen" class="chevron" name="chevronDown" />
      </button>
    </Tooltip>
  </Bubble>
</template>

<style scoped>
.now {
  @apply px-2 py-0;
}

.now[data-open="true"] {
  @apply pt-2.5;
}

.work {
  @apply px-1.5;
}

.line {
  @apply flex h-10.5 max-w-full min-w-0 items-center gap-2.5 border-0 bg-transparent px-1.5 text-left text-inherit;
}

.words {
  @apply min-w-0 ink-breathe truncate text-ink-secondary;
}

.chevron {
  @apply flex-none text-ink-tertiary transition-transform duration-slow ease-out;
}

.line[aria-expanded="true"] .chevron {
  @apply rotate-180;
}
</style>
