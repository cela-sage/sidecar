<script lang="ts" setup>
import type { Cast } from "~/utils/channel/cast";

const {
  block,
  cast,
  conversation,
  hasAbove = false,
  hasBelow = false,
  ids,
  isArriving = false,
} = defineProps<{
  block: Extract<ConversationBlock, { kind: "you" }>;
  cast: Cast;
  conversation: string;
  hasAbove?: boolean;
  hasBelow?: boolean;
  ids: string[];
  isArriving?: boolean;
}>();

const inChat = useChatSpots();
const spots = computed(() => (block.isBare ? undefined : inChat));
const said = computed(() => `my message at ${When.stamp(block.turn.at)}`);
const bubble = computed(() => ({
  message: said.value,
  source: `About ${said.value}:`,
  spot: ChatSpot.of(block.turn),
  text: block.text,
}));
</script>

<template>
  <div class="you">
    <ConversationYouPicked v-for="(element, at) in block.turn.picked" :key="at" :element="element" />
    <ConversationYouSent
      data-cmt-blocks
      :data-cmt="spots && 'message'"
      :data-cmt-chat="spots?.key"
      :data-cmt-label="said"
      :data-cmt-tell="bubble.source"
      :at="block.turn.at"
      :cast="cast"
      :conversation="conversation"
      :has-above="hasAbove"
      :has-below="hasBelow"
      :images="block.images"
      :is-arriving="isArriving"
      :is-marked="spots?.isMarked(bubble.spot)"
      :is-read="!block.turn.queued"
      :reactions="spots?.reactionsOf(bubble.spot)"
      :spot="bubble.spot"
      :text="block.text"
    >
      <template v-if="!block.isBare" #aside="{ words }">
        <ConversationTools
          v-if="spots && !block.turn.queued"
          can-reply
          @reply="spots.reply({ ...bubble, text: words })"
        />
        <ConversationYouRewind :ids="ids" :images="block.images" :text="block.text" :turn="block.turn" />
        <ConversationBlockCopy :text="block.text" />
      </template>
    </ConversationYouSent>
  </div>
</template>

<style scoped>
.you {
  @apply flex flex-col items-end gap-1.25;
}
</style>
