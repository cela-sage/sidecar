<script lang="ts" setup>
import { MenuItem, MenuLabel } from "@cela/design";
import type { ChatDetail } from "~/composables/conversation/detail";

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
    <MenuLabel>Chat detail</MenuLabel>
    <MenuItem
      v-for="(row, detail) in ROWS"
      :key="detail"
      :checked="chat.detail.value === detail"
      :detail="row.hint"
      radio
      @click="chat.detail.value = detail"
    >
      {{ row.label }}
    </MenuItem>
  </div>
</template>

<style scoped>
.rows {
  @apply flex flex-col;
}
</style>
