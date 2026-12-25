<script lang="ts" setup>
import { Icon, StateMark } from "@cela/design";
import type { PostItem } from "~/utils/channel/post";

const { item } = defineProps<{ item: PostItem }>();

const channel = $channel();
const helpers = $helper();
const helper = computed(() => helpers.of(item.id));
const isWaiting = computed(() => item.thread.isWaiting || (!!helper.value && helpers.isWaiting(helper.value)));
const atWork = computed(() => (helper.value?.phase === "working" && !isWaiting.value ? helper.value : undefined));
const isOpen = computed(() => channel.thread === item.id);
const hasReplies = computed(() => item.thread.count > 0);
const count = computed(() => {
  if (!hasReplies.value) return "Reply";
  return item.thread.count === 1 ? "1 reply" : `${item.thread.count} replies`;
});

const turn = (): void => (isOpen.value ? channel.back() : channel.openThread(item.id));
</script>

<template>
  <button
    class="replies plain-button focusable"
    :aria-expanded="isOpen"
    :data-bare="!hasReplies"
    type="button"
    @click="turn"
  >
    <span v-if="item.thread.who.length" class="pile">
      <ChannelFace v-for="one in item.thread.who" :key="one.key" is-stacked look="faded" :size="22" :speaker="one" />
    </span>
    <HelperFace v-else-if="atWork" :size="22" state="working" />
    <b v-if="hasReplies || !atWork" class="count">{{ count }}</b>
    <HelperLine v-if="atWork" class="peek" :conversation="HelperJob.keyOf(atWork)" />
    <span v-else class="peek">{{ item.thread.peek }}</span>
    <time v-if="item.thread.last" class="at" :datetime="item.thread.last">{{ When.stamp(item.thread.last) }}</time>
    <StateMark v-if="isWaiting" state="needs" />
    <Icon v-if="hasReplies || isWaiting" class="turn" name="chevronRight" />
  </button>
</template>

<style scoped>
.replies {
  @apply -mr-2.5 -ml-2 flex h-9 min-w-0 items-center gap-2 rounded-full border-0 bg-transparent pr-2.5 pl-2 text-left ink-text-body text-ink transition-colors duration-quick ease-out;
}

.replies:hover {
  @apply bg-surface;
}

.pile {
  @apply flex flex-none -space-x-1.5;
}

.count {
  @apply flex-none font-medium;
}

.replies[data-bare="true"] .count {
  @apply text-ink-tertiary;
}

.peek {
  @apply min-w-0 flex-1 truncate text-ink-secondary;
}

.at {
  @apply flex-none ink-text-small text-ink-tertiary tabular-nums;
}

.turn {
  @apply flex-none text-ink-tertiary;
}
</style>
