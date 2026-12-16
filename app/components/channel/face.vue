<script lang="ts">
import { AgentAvatar, type Agent } from "@cela/design";
import type { Role } from "~~/shared/types/workstream/state";
import type { Speaker } from "~/utils/channel/cast";

export const roleOf = (one: Speaker): Role | undefined => (one.kind === "assistant" ? "EA" : one.role);

export const agentOf = (one: Speaker): Agent =>
  faceOf({ name: one.name, role: roleOf(one), state: one.presence === "online" ? "idle" : "blocked" });
</script>

<script lang="ts" setup>
const {
  isBare = false,
  isOpenable = false,
  isStacked = false,
  look = "dot",
  size,
  speaker,
} = defineProps<{
  isBare?: boolean;
  isOpenable?: boolean;
  isStacked?: boolean;
  look?: "dot" | "plain" | "faded";
  size: number;
  speaker: Speaker;
}>();

const nav = $nav();

const presence = computed(() => (look === "dot" || speaker.presence === "removed" ? speaker.presence : undefined));
const isFaded = computed(() => look === "faded" && speaker.presence === "offline");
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
    <ChannelPeek :is-bare="isBare" :speaker="speaker">
      <OrgAgentIcon
        :icon="speaker.face.icon"
        :is-faded="isFaded"
        :is-stacked="isStacked"
        :name="speaker.name"
        :presence="presence"
        :role="roleOf(speaker)"
        :size="size"
      />
    </ChannelPeek>
  </button>
  <ChannelPeek v-else-if="speaker.face" :is-bare="isBare" :speaker="speaker">
    <OrgAgentIcon
      :icon="speaker.face.icon"
      :is-faded="isFaded"
      :is-stacked="isStacked"
      :name="speaker.name"
      :presence="presence"
      :role="roleOf(speaker)"
      :size="size"
    />
  </ChannelPeek>
  <span
    v-else-if="speaker.kind === 'you'"
    class="ink-person"
    role="img"
    :aria-label="speaker.name"
    :data-stacked="isStacked"
    :style="{ '--s': `${size}px` }"
    >{{ speaker.name.charAt(0).toUpperCase() }}</span
  >
  <AgentAvatar v-else v-bind="agentOf(speaker)" :animated="false" :size="size" />
</template>

<style scoped>
.opens {
  @apply inline-flex flex-none rounded-full border-0 bg-transparent p-0;
}

.ink-person {
  @apply ink-text-caption;
}

.ink-person[data-stacked="true"] {
  @apply ring-2 ring-surface;
}
</style>
