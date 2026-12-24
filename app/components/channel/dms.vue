<script lang="ts" setup>
import { ListRow } from "@cela/design";

const { channelName, pair } = defineProps<{ channelName: string; pair?: string }>();

const channel = $channel();
const dms = computed(() => (channel.room ? ChannelView.dmsOf(channel.room, channel.cast) : []));
const open = computed(() => dms.value.find((one) => one.id === pair));
</script>

<template>
  <PaneHead
    :back="open ? 'Back to the list' : 'Close'"
    :detail="`# ${channelName}`"
    :icon="open ? 'chevronLeft' : 'x'"
    :title="open?.names ?? 'Between agents'"
    @back="channel.back()"
  />
  <div class="scroll" data-region="channel-dms">
    <div v-if="open" class="log" role="log" :aria-label="open.names">
      <article
        v-for="(one, at) in open.messages"
        :key="at"
        class="said"
        :data-marked="one.at === channel.mark"
        :data-post="one.at"
      >
        <ChannelFace is-openable look="faded" :size="36" :speaker="one.from" />
        <div class="words">
          <ChannelBy :at="one.at" :speaker="one.from" />
          <MarkdownMessage class="text" is-framed :value="one.text" />
        </div>
      </article>
    </div>
    <template v-else>
      <ListRow v-for="dm in dms" :key="dm.id" class="row" @click="channel.show({ kind: 'dms', pair: dm.id })">
        <span class="duo">
          <ChannelFace v-for="one in dm.pair" :key="one.key" is-stacked look="faded" :size="24" :speaker="one" />
        </span>
        <span class="names">
          <span class="who">{{ dm.names }}</span>
          <span class="last">{{ dm.last }}</span>
        </span>
        <time class="at" :datetime="dm.at">{{ When.stamp(dm.at) }}</time>
      </ListRow>
    </template>
  </div>
</template>

<style scoped>
.scroll {
  @apply min-h-0 flex-1 overflow-y-auto px-2 pt-2 pb-[calc(var(--under,0px)+--spacing(3))];
}

.log {
  @apply flex flex-col gap-4 px-2 pt-4;
}

.said {
  @apply flex gap-3 rounded-lg;
}

.said[data-marked="true"] {
  @apply bg-surface-raised;
}

.words {
  @apply min-w-0 flex-1;
}

.text {
  @apply ink-text-body-lg text-pretty;
}

.row {
  @apply gap-3 py-2;
}

.duo {
  @apply flex flex-none -space-x-1.5;
}

.names {
  @apply flex min-w-0 flex-1 flex-col text-left;
}

.who {
  @apply truncate ink-text-body-strong;
}

.last {
  @apply truncate ink-text-small text-ink-secondary;
}

.at {
  @apply flex-none ink-text-small text-ink-tertiary;
}
</style>
