<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { PostItem } from "~/utils/channel-view";

const { files, isPane, item } = defineProps<{ files?: string; isPane: boolean; item: PostItem }>();
const emit = defineEmits<{ add: [anchor: HTMLElement]; react: [emoji: string]; thread: [id: string] }>();

const channel = $channel();
const canReact = computed(() => !!channel.room && !channel.room.archived);
const replies = computed(() => (item.thread?.count === 1 ? "1 reply" : `${item.thread?.count ?? 0} replies`));
</script>

<template>
  <div class="body">
    <button
      v-if="item.replyTo && !isPane"
      class="reply-to plain-button focusable"
      type="button"
      @click="emit('thread', item.replyTo.id)"
    >
      <Icon name="cornerDownRight" :size="12" /><span class="reply-to-lead">replied to a thread:</span
      ><span class="reply-to-text">{{ item.replyTo.text }}</span>
    </button>
    <Prose v-if="item.text" class="text" :cast="channel.cast" :files-of="files" is-framed :value="item.text" />
    <ProseMediaSet
      v-if="item.pictures.length"
      class="pictures"
      :conversation="files"
      :paths="item.pictures.join('\n')"
    />
    <ProsePage v-for="path in item.pages" :key="path" class="pictures" :conversation="files" :path="path" />
    <ChannelReactions
      :is-locked="!canReact"
      :reactions="item.reactions"
      @add="emit('add', $event)"
      @toggle="emit('react', $event.emoji)"
    />
    <ChannelFinished v-if="item.isFinished" :item="item" />
    <p v-if="item.isBroadcast && isPane" class="reach">
      <Icon name="cornerDownRight" :size="12" />Also sent to the channel
    </p>
    <div v-for="one in item.outside" :key="one.key" class="token">
      <span class="token-title">{{ one.name }} gets one read, and picks what to spend it on</span>
      <div class="choices">
        <span class="choice" :data-on="false">
          <span class="choice-name">This message</span>
          <span class="choice-meta">1 message</span>
        </span>
        <span class="choice" :data-on="!!one.read">
          <span class="choice-name"><Icon v-if="one.read" name="check" :size="12" />The channel up to here</span>
          <span class="choice-meta">{{
            one.read
              ? `${plural(one.lines, "message")} · ${one.name} read it at ${clockOf(one.read)}`
              : plural(one.lines, "message")
          }}</span>
        </span>
      </div>
    </div>
    <button
      v-if="item.thread && !isPane"
      class="thread plain-button focusable"
      type="button"
      @click="emit('thread', item.id)"
    >
      <span class="count" :data-waiting="item.thread.isWaiting">{{ replies }}</span>
      <span class="last">Last reply {{ clockOf(item.thread.last) }}</span>
    </button>
  </div>
</template>

<style scoped>
.body {
  @apply flex min-w-0 flex-col gap-1;
}

.text {
  @apply ink-text-body text-pretty text-ink;
}

.pictures {
  @apply w-full;
}

.reply-to {
  @apply flex min-w-0 items-center gap-1.5 self-start border-0 bg-transparent p-0 text-left ink-text-caption text-ink-secondary;
}

.reply-to-lead {
  @apply flex-none;
}

.reply-to-text {
  @apply min-w-0 truncate text-ink;
}

.reach {
  @apply m-0 flex items-center gap-1.5 ink-text-caption text-ink-tertiary;
}

.token {
  @apply mt-1.5 flex max-w-130 flex-col gap-2 rounded-lg bg-surface px-3 pt-2.5 pb-3;
}

.token-title {
  @apply ink-text-caption font-medium text-ink;
}

.choices {
  @apply grid grid-cols-2 gap-1.5;
}

.choice {
  @apply flex flex-col gap-0.5 rounded-md bg-surface-raised px-2.5 py-2;
}

.choice[data-on="true"] {
  @apply bg-line;
}

.choice-name {
  @apply flex items-center gap-1.5 ink-text-caption font-medium text-ink-secondary;
}

.choice[data-on="true"] .choice-name {
  @apply text-ink;
}

.choice-meta {
  @apply ink-text-meta text-ink-tertiary;
}

.thread {
  @apply inline-flex h-7 items-center gap-2 self-start rounded-full border-0 bg-transparent px-2.5 transition-colors duration-quick ease-out hover:bg-surface;
}

.count {
  @apply ink-text-caption font-medium text-ink;
}

.count[data-waiting="true"] {
  @apply text-ink underline underline-offset-2;
}

.last {
  @apply ink-text-caption text-ink-tertiary;
}
</style>
