<script lang="ts" setup>
import type { ChatDetail } from "~/composables/useChatDetail";

const chat = useChatDetail();

const options: { hint: string; label: string; value: ChatDetail }[] = [
  { hint: "Your messages and Claude's answers, nothing else", label: "Answers", value: "answers" },
  { hint: "The chat with its tool calls tidied up", label: "Default", value: "default" },
  { hint: "Every tool call on its own row, with its input and output", label: "Verbose", value: "verbose" },
];
</script>

<template>
  <UiSegmented v-model="chat.detail.value" data-region="detail-toggle" :options="options" />
</template>
