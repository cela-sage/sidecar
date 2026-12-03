<script lang="ts" setup>
import { ListTree, MessageSquareText, ScrollText } from "@lucide/vue";
import type { Component } from "vue";
import type { ChatDetail } from "~/composables/useChatDetail";

interface DetailRow {
  hint: string;
  icon: Component;
  label: string;
}

const ROWS: Record<ChatDetail, DetailRow> = {
  answers: { hint: "Your messages and Claude's answers, nothing else", icon: MessageSquareText, label: "Answers" },
  default: { hint: "The chat with its tool calls tidied up", icon: ListTree, label: "Default" },
  verbose: { hint: "Every tool call on its own row, with its input and output", icon: ScrollText, label: "Verbose" },
};

const chat = useChatDetail();
</script>

<template>
  <div class="rows" role="group" aria-label="Chat detail" data-region="chat-detail">
    <span class="head">Chat detail</span>
    <UiMenuItem
      v-for="(row, detail) in ROWS"
      :key="detail"
      :aria-pressed="chat.detail.value === detail"
      :icon="row.icon"
      @click="chat.detail.value = detail"
    >
      <span class="row">
        <span>{{ row.label }}</span>
        <span class="hint">{{ row.hint }}</span>
      </span>
    </UiMenuItem>
  </div>
</template>

<style scoped>
.rows {
  @apply flex flex-col gap-0.5 border-b border-b-line pb-1;
}

.head {
  @apply px-2.5 pt-1.5 pb-1 ink-text-caption text-ink-secondary;
}

.row {
  @apply flex min-w-0 flex-1 flex-col text-left;
}

.hint {
  @apply ink-text-caption text-ink-secondary;
}
</style>
