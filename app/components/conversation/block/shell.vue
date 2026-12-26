<script lang="ts" setup>
import { Bubble } from "@cela/design";
import type { ShellRun } from "~~/shared/types/shell";

const { conversation, run, shown } = defineProps<{ conversation: string; run?: ShellRun; shown?: ShellShown }>();

const command = computed(() => shown?.command ?? run?.command ?? "");
</script>

<template>
  <Bubble side="mine">
    <template #attached>
      <ConversationCommand :command="command" :conversation="conversation" :run="run" :shown="shown" />
    </template>
  </Bubble>
</template>
