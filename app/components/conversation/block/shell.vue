<script lang="ts" setup>
import type { ShellRun } from "~~/shared/types/shell";

const { conversation, run, shown } = defineProps<{ conversation: string; run?: ShellRun; shown?: ShellShown }>();

const command = computed(() => shown?.command ?? run?.command ?? "");
</script>

<template>
  <ConversationCommand :command="command" :conversation="conversation" :run="run" :shown="shown" side="mine" />
</template>
