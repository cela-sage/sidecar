<script lang="ts" setup>
const { command, conversation, message } = defineProps<{ command: string; conversation: string; message: string }>();

const shell = $shell();
void shell.load(conversation);

const run = computed(() =>
  shell.of(conversation).findLast((one) => one.message === message && one.command === command),
);
</script>

<template>
  <ConversationCommand :command="command" :conversation="conversation" :message="message" :run="run" />
</template>
