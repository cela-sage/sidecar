<script lang="ts" setup>
import type { ChatDetail } from "~/composables/useChatDetail";

interface DetailRow {
  hint: string;
  label: string;
}

const ROWS: Record<ChatDetail, DetailRow> = {
  answers: { hint: "Your messages and Claude's answers, nothing else", label: "Answers" },
  default: { hint: "The chat with its tool calls tidied up", label: "Default" },
  verbose: { hint: "Every tool call on its own row, with its input and output", label: "Verbose" },
};

const chat = useChatDetail();
</script>

<template>
  <div class="rows" role="group" aria-label="Chat detail" data-region="chat-detail">
    <span class="ink-menu__label">Chat detail</span>
    <button
      v-for="(row, detail) in ROWS"
      :key="detail"
      class="ink-menu__item row"
      role="menuitemradio"
      type="button"
      :aria-checked="chat.detail.value === detail"
      @click="chat.detail.value = detail"
    >
      <span>{{ row.label }}</span>
      <span class="hint">{{ row.hint }}</span>
    </button>
  </div>
</template>

<style scoped>
.rows {
  @apply flex flex-col;
}

.row {
  @apply h-auto flex-col items-start gap-0 py-1.5 whitespace-normal;
}

.row[aria-checked="true"] {
  @apply bg-line;
}

.hint {
  @apply ink-text-caption text-ink-secondary;
}
</style>
