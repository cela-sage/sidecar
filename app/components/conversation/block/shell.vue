<script lang="ts" setup>
import type { ShellRun } from "~~/shared/types/shell";

const { conversation, run, shown } = defineProps<{ conversation: string; run?: ShellRun; shown?: ShellShown }>();

const command = computed(() => shown?.command ?? run?.command ?? "");
const side = computed(() => (run?.by ? undefined : "mine"));
</script>

<template>
  <ConversationCommand :command="command" :conversation="conversation" :run="run" :shown="shown" :side="side" />
</template>
