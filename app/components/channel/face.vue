<script lang="ts">
import type { Agent } from "@cela/design";
import type { AgentPresence } from "~~/shared/types/conversation/status";
import type { Role } from "~~/shared/types/workstream/state";
import type { Speaker } from "~/utils/channel/cast";

const roleOf = (one: Speaker): Role | undefined => (one.kind === "assistant" ? "EA" : one.role);

/** Who an agent is and whether they are up, as every face of theirs shows it. */
export const agentOf = (one: Speaker): Agent & { asleep: boolean } => ({
  ...faceOf({ ...one.face, name: one.name, role: roleOf(one) }),
  asleep: isShut(roleOf(one), one.presence),
});
</script>

<script lang="ts" setup>
const { isOpenable = false, size, speaker } = defineProps<{ isOpenable?: boolean; size: number; speaker: Speaker }>();

const helpers = $helper();
const nav = $nav();

const presence = computed((): AgentPresence =>
  speaker.role === "OA" && helpers.isGone(speaker.key) ? "offline" : speaker.presence,
);
const canOpen = computed(() => isOpenable && speaker.presence !== "removed");

const open = (): void => nav.go({ kind: "conversation", key: speaker.key });
</script>

<template>
  <button
    v-if="canOpen && speaker.face"
    class="opens plain-button focusable"
    type="button"
    :aria-label="`Open ${speaker.name}'s conversation`"
    @click="open"
  >
    <OrgAgentIcon :face="speaker.face" :name="speaker.name" :presence="presence" :role="roleOf(speaker)" :size="size" />
  </button>
  <span
    v-else-if="speaker.kind === 'you'"
    class="ink-person"
    role="img"
    :aria-label="speaker.name"
    :style="{ '--s': `${size}px` }"
  >
    {{ speaker.name.charAt(0).toUpperCase() }}
  </span>
  <OrgAgentIcon
    v-else
    :face="speaker.face"
    :name="speaker.name"
    :presence="presence"
    :role="roleOf(speaker)"
    :size="size"
  />
</template>

<style scoped>
.opens {
  @apply inline-flex flex-none rounded-full border-0 bg-transparent p-0;
}

.ink-person {
  @apply ink-text-caption;
}
</style>
