<script lang="ts" setup>
import { TerminalBlock } from "@cela/design";

const { command, exit, text, time } = defineProps<{
  command: string;
  exit?: number;
  text: string;
  time?: string;
}>();
</script>

<template>
  <TerminalBlock class="block" :command="command" :duration="time" :exit-code="exit" :output="text" />
</template>

<style scoped>
.block {
  @apply mb-[1lh];
}
</style>
