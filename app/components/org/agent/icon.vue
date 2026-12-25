<script lang="ts" setup>
import { type Agent, AgentAvatar } from "@cela/design";
import type { AgentPresence } from "~~/shared/types/conversation/status";
import type { Role } from "~~/shared/types/workstream/state";

const {
  born,
  name = "Agent",
  presence,
  role,
  size = 20,
  state = "idle",
} = defineProps<{
  born?: string;
  name?: string;
  presence?: AgentPresence;
  role: Role | undefined;
  size?: number;
  state?: Agent.State;
}>();

const label = computed(() => [name, presence].filter(Boolean).join(", "));
const isAsleep = computed(() => presence === "offline" || presence === "removed");
</script>

<template>
  <span class="agent-icon" role="img" :aria-label="label">
    <AgentAvatar
      aria-hidden="true"
      :animated="state !== 'idle' && state !== 'error'"
      :asleep="isAsleep"
      v-bind="faceOf({ name, born, role, state })"
      :size="size"
    />
  </span>
</template>

<style scoped>
.agent-icon {
  @apply relative inline-grid flex-none place-items-center align-middle;
}
</style>
