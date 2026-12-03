<script lang="ts" setup>
import { User } from "@lucide/vue";
import type { Speaker } from "~/utils/channel-cast";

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
      :size="size"
    />
  </ChannelPeek>
  <span
    v-else
    class="tile"
    role="img"
    :aria-label="speaker.name"
    :data-kind="speaker.kind"
    :data-presence="speaker.presence"
    :data-stacked="isStacked"
    :style="{ '--size': `${size}px` }"
  >
    <UiIcon v-if="speaker.kind === 'you'" :icon="User" size="sm" />
    <ClaudeMascot v-else-if="speaker.kind === 'assistant'" state="idle" :size="Math.round(size * 0.7)" />
    <template v-else>{{ speaker.name.charAt(0).toUpperCase() }}</template>
  </span>
</template>

<style scoped>
.opens {
  @apply inline-flex flex-none rounded-md border-0 bg-transparent p-0;
}

.tile {
  @apply inline-flex size-(--size) flex-none items-center justify-center rounded-md bg-surface-raised ink-text-caption font-medium text-ink-secondary;
}

.tile[data-kind="you"] {
  @apply bg-ink text-canvas;
}

.tile[data-stacked="true"] {
  @apply ring-2 ring-surface;
}

.tile[data-presence="removed"] {
  @apply opacity-50 grayscale;
}
</style>
