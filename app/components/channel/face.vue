<script lang="ts">
import type { Agent } from "@cela/design";
import type { AgentPresence } from "~~/shared/types/conversation/status";
import type { Role } from "~~/shared/types/workstream/state";
import type { Speaker } from "~/utils/channel/cast";

const roleOf = (one: Speaker): Role | undefined => (one.kind === "assistant" ? "EA" : one.role);

export const agentOf = (one: Speaker): Agent => faceOf({ name: one.name, born: one.face?.born, role: roleOf(one) });
</script>

<script lang="ts" setup>
const {
  isOpenable = false,
  look = "presence",
  size,
  speaker,
} = defineProps<{
  isOpenable?: boolean;
  /** Plain beside what an agent wrote, where the face says who and its eyes stay open. */
  look?: "presence" | "plain";
  size: number;
  speaker: Speaker;
}>();

const helpers = $helper();
const nav = $nav();

const isHome = computed(() => speaker.role === "OA" && (speaker.presence !== "online" || helpers.isGone(speaker.key)));
const presence = computed((): AgentPresence | undefined => {
  if (isHome.value) return "offline";
  return look === "presence" ? speaker.presence : undefined;
});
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
    <OrgAgentIcon
      :born="speaker.face.born"
      :name="speaker.name"
      :presence="presence"
      :role="roleOf(speaker)"
      :size="size"
    />
  </button>
  <span
    v-else-if="speaker.kind === 'you'"
    class="ink-person"
    role="img"
    :aria-label="speaker.name"
    :style="{ '--s': `${size}px` }"
    >{{ speaker.name.charAt(0).toUpperCase() }}</span
  >
  <OrgAgentIcon
    v-else
    :born="speaker.face?.born"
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
