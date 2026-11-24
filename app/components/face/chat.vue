<script lang="ts" setup>
import { MessageSquare } from "@lucide/vue";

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
  <button
    class="stripe plain-button focusable"
    type="button"
    aria-label="Show the conversation"
    :data-tip="
      stage.isCramped ? `Conversation · closes the sidebar, since both don't fit` : 'Conversation · show the chat'
    "
    @click="stage.reveal()"
  >
    <UiIcon :icon="MessageSquare" size="sm" />
    <span class="name">Conversation</span>
    <span v-if="dot" class="dot" role="img" :aria-label="dot.label" :data-tone="dot.tone" />
  </button>
</template>

<style scoped>
.stripe {
  @apply flex w-9 flex-none flex-col items-center gap-2 border-0 border-r border-r-border bg-canvas py-3.5 text-muted transition-colors duration-(--duration-fast) ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .stripe:hover {
    @apply text-fg;
  }
}

.name {
  @apply typo-caption-strong;
  writing-mode: vertical-rl;
}

.dot {
  @apply size-1.5 rounded-full;
}

.dot[data-tone="working"] {
  @apply bg-primary;
}

.dot[data-tone="needs"] {
  @apply bg-error;
}

@media (prefers-reduced-motion: reduce) {
  .stripe {
    @apply transition-none;
  }
}
</style>
