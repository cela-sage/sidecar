<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";

const { conversation } = defineProps<{ conversation: string }>();

const nav = $nav();
const { chat } = $code();
</script>

<template>
  <Tooltip label="Only the chat">
    <IconButton icon="maximize" label="Only the chat" @click="nav.go({ key: conversation, kind: 'conversation' })" />
  </Tooltip>
  <Tooltip label="Close the chat">
    <IconButton icon="x" label="Close the chat" @click="chat.close()" />
  </Tooltip>
</template>
