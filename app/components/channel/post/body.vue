<script lang="ts" setup>
import { Icon, ListRow } from "@cela/design";
import type { PostItem } from "~/utils/channel/view";

const { files, isPane, item } = defineProps<{ files?: string; isPane: boolean; item: PostItem }>();
const emit = defineEmits<{ thread: [id: string] }>();

const channel = $channel();
const post = computed(() =>
  item.speaker.kind !== "you" && channel.room
    ? { by: item.speaker.key, id: item.id, channel: channel.room.slug }
    : undefined,
);
</script>

<template>
  <div class="body">
    <ListRow v-if="item.replyTo && !isPane" class="reply-to" @click="emit('thread', item.replyTo.id)">
      <Icon name="cornerDownRight" :size="12" /><span class="reply-to-lead">replied to a thread:</span
      ><span class="reply-to-text">{{ item.replyTo.text }}</span>
    </ListRow>
    <MarkdownMessage
      v-if="item.text"
      class="text"
      :cast="channel.cast"
      :files-of="files"
      is-framed
      :post="post"
      :value="item.text"
    />
    <MarkdownMediaSet
      v-if="item.pictures.length"
      class="pictures"
      :conversation="files"
      :paths="item.pictures.join('\n')"
    />
    <MarkdownPage v-for="path in item.pages" :key="path" class="pictures" :conversation="files" :path="path" />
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
  @apply flex min-w-0 items-center gap-1.5 self-start text-left ink-text-caption text-ink-secondary;
}

.reply-to-lead {
  @apply flex-none;
}

.reply-to-text {
  @apply min-w-0 truncate text-ink;
}
</style>
