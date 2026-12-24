<script lang="ts" setup>
import type { PostedRow } from "~/utils/channel/artifacts";

const { channelName } = defineProps<{ channelName: string }>();

const channel = $channel();
const titleOf = ({ meta }: PostedRow): string => meta.title || deslug(meta.slug);
</script>

<template>
  <PaneHead back="Back to the channel" :detail="`# ${channelName}`" title="What they made" @back="channel.back()" />
  <div class="scroll" data-region="channel-made">
    <button
      v-for="row in channel.artifacts"
      :key="row.meta.slug"
      class="row plain-button focusable"
      type="button"
      @click="channel.showPage(row.meta.slug)"
    >
      <ChannelThumb :slug="row.meta.slug" />
      <span class="words">
        <span class="title">{{ titleOf(row) }}</span>
        <span class="by">{{ row.speaker.name }}</span>
      </span>
      <time class="at" :datetime="row.at">{{ When.stamp(row.at) }}</time>
    </button>
  </div>
</template>

<style scoped>
.scroll {
  @apply flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pt-2 pb-[calc(var(--under,0px)+--spacing(3))];
}

.row {
  @apply flex w-full flex-none items-center gap-3 rounded-lg border-0 bg-transparent px-2 py-2 text-left text-ink;
}

.row:hover {
  @apply bg-surface-raised;
}

.words {
  @apply flex min-w-0 flex-1 flex-col;
}

.title {
  @apply truncate ink-text-body-strong;
}

.by {
  @apply truncate ink-text-small text-ink-secondary;
}

.at {
  @apply flex-none ink-text-small text-ink-tertiary;
}
</style>
