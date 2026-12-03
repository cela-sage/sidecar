<script lang="ts" setup>
import { type Agent, AgentAvatar } from "@cela/design";
import type { AgentPresence } from "~~/shared/types/session";
import type { Role } from "~~/shared/types/task";

// icon is the old pixel face's index, kept so callers stay as they were: Ink draws the face from the name.
const {
  isFaded = false,
  isSelected = false,
  isStacked = false,
  name = "Agent",
  presence,
  role,
  size = 20,
  state = "idle",
} = defineProps<{
  icon: number;
  isFaded?: boolean;
  isSelected?: boolean;
  isStacked?: boolean;
  name?: string;
  presence?: AgentPresence;
  role?: Role;
  size?: number;
  state?: Agent.State;
}>();

const label = computed(() => [name, presence].filter(Boolean).join(", "));
const isAway = computed(() => isFaded || presence === "offline" || presence === "removed");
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
      :animated="state === 'needs'"
      :mono="isAway"
      :name="name"
      :rank="rankOf(role)"
      :size="size"
      :state="state"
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
