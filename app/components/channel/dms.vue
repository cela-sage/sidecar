<script lang="ts" setup>
import { ListRow } from "@cela/design";
import { talkOf } from "~/composables/conversation";

const { channelName, pair } = defineProps<{ channelName: string; pair?: string }>();

const channel = $channel();
const dms = computed(() => (channel.room ? ChannelView.dmsOf(channel.room, channel.cast) : []));
const open = computed(() => dms.value.find((one) => one.id === pair));
const talk = talkOf({
  blocks: computed(() => ChannelView.blocksOf(open.value?.messages ?? [], channel.mark)),
  key: computed(() => open.value?.id ?? ""),
});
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
      <ConversationStream has-times :talk="talk" />
    </div>
    <template v-else>
      <ListRow v-for="dm in dms" :key="dm.id" class="row" @click="channel.show({ kind: 'dms', pair: dm.id })">
        <span class="duo">
          <ChannelFace v-for="one in dm.pair" :key="one.key" :size="24" :speaker="one" />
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
  @apply @container/conversation flex flex-col gap-3.5 px-2 pt-4;
}

.row {
  @apply gap-3 py-2;
}

.duo {
  @apply flex flex-none gap-1;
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
