<script lang="ts" setup>
import { ToolCall } from "@cela/design";

const { additions, deletions, kind, status, target, time } = defineProps<{
  additions?: number;
  deletions?: number;
  kind?: "edit" | "read" | "run" | "search" | "think" | "tool" | "web";
  status?: "error" | "ok" | "running" | "stopped";
  target: string;
  time?: string;
}>();
const slots = useSlots();
</script>

<template>
  <ToolCall
    class="block"
    :additions="additions"
    :deletions="deletions"
    :duration="time"
    :kind="kind"
    :status="status"
    :target="target"
  >
    <template v-if="slots.default" #default><slot /></template>
  </ToolCall>
</template>

<style scoped>
.block {
  @apply mb-[1lh];
}
</style>
