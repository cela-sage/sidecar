<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";

const sc = useSidecar();
const busy = $busy();
const presence = $presence();
const stage = $face();

const dot = computed(() => {
  const key = sc.sessionKey.value ?? "";
  if (presence.isOffline) return undefined;
  const session = sc.sessions.value.find((one) => one.key === key);
  if (busy.keys[key]?.asking || session?.status === "waiting") return { label: "Claude waits on you", tone: "needs" };
  return busy.keys[key]?.doing ? { label: "Claude is working", tone: "working" } : undefined;
});
</script>

<template>
  <Tooltip :label="stage.isCramped ? `Closes the sidebar, since both don't fit` : 'Show the chat'">
    <button
      class="stripe plain-button focusable"
      type="button"
      aria-label="Show the conversation"
      @click="stage.reveal()"
    >
      <Icon name="message" :size="14" />
      <span class="name">Conversation</span>
      <span v-if="dot" class="dot" role="img" :aria-label="dot.label" :data-tone="dot.tone" />
    </button>
  </Tooltip>
</template>

<style scoped>
.stripe {
  @apply flex w-9 flex-none flex-col items-center gap-2 border-0 border-r border-r-line bg-canvas py-3.5 text-ink-secondary transition-colors duration-quick ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .stripe:hover {
    @apply text-ink;
  }
}

.name {
  @apply ink-text-caption font-medium;
  writing-mode: vertical-rl;
}

.dot {
  @apply size-1.5 rounded-full;
}

.dot[data-tone="working"] {
  @apply bg-invert;
}

.dot[data-tone="needs"] {
  @apply bg-danger;
}

@media (prefers-reduced-motion: reduce) {
  .stripe {
    @apply transition-none;
  }
}
</style>
