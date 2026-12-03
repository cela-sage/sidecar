<script lang="ts">
import { AgentAvatar, type Agent } from "@cela/design";

export type MascotState = "idle" | "thinking" | "coding" | "investigating" | "running" | "waiting" | "asleep";

export const MASCOT_STATE: Record<MascotState, Agent.State> = {
  asleep: "idle",
  coding: "working",
  idle: "idle",
  investigating: "working",
  running: "working",
  thinking: "thinking",
  waiting: "needs",
};
</script>

<script lang="ts" setup>
const { size = 44, state = "idle" } = defineProps<{ size?: number; state?: MascotState }>();
</script>

<template>
  <AgentAvatar
    :animated="state !== 'asleep'"
    :mono="state === 'asleep'"
    :size="size"
    v-bind="faceOf({ name: 'Chief of Staff', role: 'EA', state: MASCOT_STATE[state] })"
  />
</template>
