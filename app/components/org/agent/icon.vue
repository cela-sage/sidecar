<script lang="ts" setup>
import { type Agent, AgentAvatar } from "@cela/design";
import type { AgentFace, AgentPresence } from "~~/shared/types/conversation/status";
import type { Role } from "~~/shared/types/workstream/state";

const {
  face,
  name = "Agent",
  presence,
  role,
  size = 20,
  state = "idle",
} = defineProps<{
  face?: AgentFace;
  name?: string;
  presence?: AgentPresence;
  role: Role | undefined;
  size?: number;
  state?: Agent.State;
}>();

const root = useTemplateRef<HTMLElement>("root");
const shown = computed(() => faceOf({ ...face, name, role, state }));
const label = computed(() => [name, presence].filter(Boolean).join(", "));
const isAsleep = computed(() => presence === "offline" || presence === "removed");

useLookPop(root, () => shown.value);
</script>

<template>
  <span ref="root" class="agent-icon" role="img" :aria-label="label">
    <AgentAvatar
      aria-hidden="true"
      :animated="state !== 'idle' && state !== 'error'"
      :asleep="isAsleep"
      v-bind="shown"
      :size="size"
    />
  </span>
</template>

<style scoped>
.agent-icon {
  @apply relative inline-grid flex-none origin-bottom place-items-center align-middle;
}
</style>
