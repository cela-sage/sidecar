<script lang="ts" setup>
import type { RuleAddress } from "~~/lib/sidecar/rules";
import type { RoomKind } from "~/utils/channel-members";
import type { ChannelTab } from "~/utils/channel-view";

const sc = useSidecar();
const task = $task();
const channel = $channel();

const meta = computed(() => Tasks.of(sc.catalogue.value).find((one) => one.slug === task.slug));
const record = computed(() => Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === task.slug));

const scope = computed((): RuleAddress | undefined => {
  const project = record.value?.task.project;
  if (!project || !record.value) return undefined;
  if (channel.kind === "domain") return { project, domain: record.value.task.domain };
  return channel.kind === "team" ? { project, team: record.value.slug } : undefined;
});

const SCOPE_TIPS: Record<RoomKind, string> = {
  domain: "What this domain owns and leaves to others, and its rules",
  team: "What this team owns and leaves to others, and its rules",
  other: "The workstream's document and its history",
};

const tabs = computed((): { value: ChannelTab; label: string; tip: string; count?: number }[] => [
  { value: "messages", label: "Messages", tip: "The channel" },
  { value: "dms", label: "DMs", tip: "DMs between the channel's agents", count: channel.room?.dms.length },
  { value: "document", label: scope.value ? "Scope" : "Document", tip: SCOPE_TIPS[channel.kind] },
  {
    value: "arts",
    label: "Artifacts",
    tip: "What was posted in this channel",
    count: channel.artifacts.total,
  },
]);
</script>

<template>
  <section class="front" :aria-label="`#${task.slug}`" data-region="channel-front">
    <header class="top"><ChannelTitle /></header>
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
      <ChannelScope v-else-if="scope" :address="scope" :title="`Scope of ${record?.title}`" />
      <TaskFront v-else />
    </div>
  </section>
</template>

<style scoped>
.front {
  @apply absolute inset-0 flex flex-col bg-surface;
}

.top {
  @apply flex h-11 flex-none items-center px-2 pt-1;
}

.tabs {
  @apply flex h-10 flex-none items-stretch gap-0.5 border-b border-b-line px-2.5;
}

.tab {
  @apply inline-flex items-center gap-1.5 border-0 bg-transparent px-2.5 ink-text-body-strong whitespace-nowrap text-ink-secondary transition-[color,box-shadow] duration-quick ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .tab:hover {
    @apply text-ink;
  }
}

.tab[aria-selected="true"] {
  @apply text-ink inset-shadow-[0_-2px_0_var(--ink)];
}

.count {
  @apply ink-text-meta font-medium text-ink-secondary;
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
