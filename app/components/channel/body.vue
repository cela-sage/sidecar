<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { PostItem } from "~/utils/channel-view";

const { files, isPane, item } = defineProps<{ files?: string; isPane: boolean; item: PostItem }>();
const emit = defineEmits<{ thread: [id: string] }>();

const channel = $channel();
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
</style>
