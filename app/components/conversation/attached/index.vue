<script lang="ts" setup>
import type { MessageAttachment } from "~~/shared/types/conversation/turn/message";

const { at, attached, conversation, message } = defineProps<{
  /** When they were sent. */
  at?: number;
  attached: MessageAttachment[];
  conversation: string;
  /** What names the message they hang on. */
  message: string;
}>();

const MEDIA = new Set<FileKind | undefined>(["audio", "image", "video"]);

const media = computed(() =>
  attached.flatMap((one) => (one.kind === "file" && MEDIA.has(FileKind.of(one.path)) ? [one.path] : [])).join("\n"),
);
const cards = computed(() => attached.filter((one) => one.kind !== "file" || !MEDIA.has(FileKind.of(one.path))));
</script>

<template>
  <div class="attached" data-region="attached">
    <MarkdownMediaSet v-if="media" class="media" :conversation="conversation" :paths="media" />
    <template v-for="(one, place) in cards" :key="place">
      <MarkdownPage
        v-if="one.kind === 'file' && FileKind.of(one.path) === 'page'"
        class="page"
        :conversation="conversation"
        :path="one.path"
      />
      <ConversationAttachedFile v-else-if="one.kind === 'file'" :path="one.path" />
      <ConversationAttachedThread v-else-if="one.kind === 'thread'" :at="at" :channel="one.channel" :post="one.post" />
      <ConversationAttachedTicket v-else-if="one.kind === 'ticket'" :id="one.id" />
      <ConversationAttachedCommand
        v-else-if="one.kind === 'command'"
        :command="one.command"
        :conversation="conversation"
        :message="message"
      />
      <ConversationAttachedAgent v-else-if="one.kind === 'agent'" :agent="one.key" />
      <ConversationAttachedColors v-else-if="one.kind === 'colors'" :domain="one.domain" />
      <ConversationAttachedProjectColor v-else-if="one.kind === 'project-color'" :project="one.project" />
      <ConversationAttachedFaces v-else-if="one.kind === 'faces'" :agent="one.agent" />
      <ConversationAttachedLink v-else :title="one.title" :url="one.url" />
    </template>
  </div>
</template>

<style scoped>
.attached {
  @apply flex w-full min-w-0 flex-col items-start gap-1;
}

.media {
  @apply w-full;
}

.page {
  @apply mb-0 w-full;
}

.page :deep(.view) {
  @apply rounded-lg;
}
</style>
