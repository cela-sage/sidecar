<script lang="ts" setup>
import { type Agent, AgentAvatar } from "@cela/design";
import type { AgentPresence } from "~~/shared/types/conversation/status";
import type { Role } from "~~/shared/types/workstream/state";

// icon is the old pixel face's index, kept so callers stay as they were: Ink draws the face from the name.
const {
  born,
  isFaded = false,
  isSelected = false,
  isStacked = false,
  name = "Agent",
  presence,
  role,
  size = 20,
  state = "idle",
} = defineProps<{
  born?: string;
  icon: number;
  isFaded?: boolean;
  isSelected?: boolean;
  isStacked?: boolean;
  name?: string;
  presence?: AgentPresence;
  role: Role | undefined;
  size?: number;
  state?: Agent.State;
}>();

const label = computed(() => [name, presence].filter(Boolean).join(", "));
// Offline is asleep: Ink draws it grey with its eyes shut. Faded and removed only step back.
const isAsleep = computed(() => presence === "offline");
const isAway = computed(() => !isAsleep.value && (isFaded || presence === "removed"));
</script>

<template>
  <span
    class="agent-icon"
    role="img"
    :aria-label="label"
    :data-away="isAway"
    :data-selected="isSelected"
    :data-stacked="isStacked"
  >
    <AgentAvatar
      aria-hidden="true"
      :animated="state !== 'idle' && state !== 'error'"
      :asleep="isAsleep"
      :mono="isAway"
      v-bind="faceOf({ name, born, role, state })"
      :size="size"
    />
  </span>
</template>

<style scoped>
.agent-icon {
  @apply relative inline-grid flex-none place-items-center align-middle;
}

.agent-icon[data-away="true"] {
  @apply opacity-50;
}

.agent-icon[data-stacked="true"] {
  @apply rounded-full ring-2 ring-surface;
}

.agent-icon[data-selected="true"] {
  @apply rounded-full outline-2 outline-offset-2 outline-ink;
}
</style>
