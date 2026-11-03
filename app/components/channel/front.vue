<script lang="ts" setup>
import type { ChannelTab } from "~/utils/channel-view";

const sc = useSidecar();
const task = $task();
const channel = $channel();

const meta = computed(() => Tasks.of(sc.catalogue.value).find((one) => one.slug === task.slug));

const tabs = computed((): { value: ChannelTab; label: string; tip: string; count?: number }[] => [
  { value: "messages", label: "Messages", tip: "The channel" },
  { value: "dms", label: "DMs", tip: "DMs between the channel's agents", count: channel.room?.dms.length },
  { value: "document", label: "Document", tip: "The workstream's document and its history" },
  {
    value: "arts",
    label: "Artifacts",
    tip: "What the channel's members built, posted or not",
    count: channel.artifacts.total,
  },
]);
</script>

<template>
  <section class="front" :aria-label="`#${task.slug}`" data-region="channel-front">
    <div class="tabs" role="tablist" aria-label="Channel">
      <button
        v-for="one in tabs"
        :key="one.value"
        class="tab plain-button focusable"
        role="tab"
        type="button"
        :aria-selected="channel.tab === one.value"
        :data-tip="one.tip"
        @click="channel.tab = one.value"
      >
        {{ one.label }}<span v-if="one.count" class="count">{{ one.count }}</span>
      </button>
    </div>

    <div class="body">
      <ChannelMessages v-if="channel.tab === 'messages'" :meta="meta" />
      <ChannelDms v-else-if="channel.tab === 'dms'" />
      <ChannelArtifacts v-else-if="channel.tab === 'arts'" />
      <TaskFront v-else />
    </div>
  </section>
</template>

<style scoped>
.front {
  @apply absolute inset-0 flex flex-col bg-raised;
}

.tabs {
  @apply flex h-10 flex-none items-stretch gap-0.5 border-b border-b-border px-2.5;
}

.tab {
  @apply inline-flex items-center gap-1.5 border-0 bg-transparent px-2.5 typo-body-strong whitespace-nowrap text-muted transition-[color,box-shadow] duration-(--duration-fast) ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .tab:hover {
    @apply text-fg;
  }
}

.tab[aria-selected="true"] {
  @apply text-fg inset-shadow-[0_-2px_0_var(--ink)];
}

.count {
  @apply typo-mono-micro font-medium text-muted;
}

.body {
  @apply relative flex min-h-0 flex-1;
}

@media (prefers-reduced-motion: reduce) {
  .tab {
    @apply transition-none;
  }
}
</style>
