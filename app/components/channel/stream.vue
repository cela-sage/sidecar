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
        isQuiet: channel.kind === "jobs",
        now: new Date(day.value),
      })
    : [],
);
const root = useTemplateRef<HTMLElement>("root");
useMarkedPost(root);
</script>

<template>
  <div ref="root" class="scroll">
    <!-- Keyed by the channel, so only a post that comes while it is open slides in. -->
    <TransitionGroup
      :key="channel.room?.slug"
      aria-label="Threads"
      class="log"
      data-region="channel-log"
      name="post"
      role="log"
      tag="div"
    >
      <p v-if="channel.room && !items.length" key="empty" class="empty">Nothing here yet</p>
      <template v-for="item in items" :key="item.id">
        <ChannelPost v-if="item.kind === 'post'" is-root :item="item" />
        <ConversationBlockNote v-else :text="item.text" :tip="item.tip" />
      </template>
    </TransitionGroup>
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

/* Your own post is there from the press, so the stored one takes its place without a move. */
.post-enter-active:not([data-by="you"]) {
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
}

.post-leave-active {
  @apply hidden;
}

.empty {
  @apply m-0 py-6 text-center ink-text-small text-ink-tertiary;
}
</style>
