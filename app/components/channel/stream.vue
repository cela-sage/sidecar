<script lang="ts" setup>
import { useNow } from "@vueuse/core";

const channel = $channel();
const now = useNow({ interval: 60_000 });

// A string, so the stream rebuilds when the day turns and not every minute, which would redraw every post.
const day = computed(() => now.value.toDateString());
const items = computed(() =>
  channel.room
    ? ChannelView.streamOf({
        channel: channel.room,
        cast: channel.cast,
        since: channel.since,
        now: new Date(day.value),
      })
    : [],
);
const root = useTemplateRef<HTMLElement>("root");
useMarkedPost(root);
</script>

<template>
  <div ref="root" class="scroll">
    <div class="log" aria-label="Threads" data-region="channel-log" role="log">
      <p v-if="channel.room && !items.length" class="empty">Nothing here yet</p>
      <template v-for="item in items" :key="item.id">
        <ChannelPost v-if="item.kind === 'post'" is-root :item="item" />
        <ChannelNote v-else :item="item" />
      </template>
    </div>
  </div>
</template>

<style scoped>
/* Reversed, so the newest thread stays in view and a reader scrolled up is left alone. */
.scroll {
  @apply flex min-h-0 flex-1 flex-col-reverse overflow-y-auto;
}

.log {
  @apply mx-auto box-border flex w-full max-w-220 flex-col gap-3 px-4 pt-6 pb-[calc(var(--under,0px)+--spacing(3))];
}

.empty {
  @apply m-0 py-6 text-center ink-text-small text-ink-tertiary;
}
</style>
