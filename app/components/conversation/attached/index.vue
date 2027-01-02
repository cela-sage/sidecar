<script lang="ts" setup>
import type { MessageAttachment } from "~~/shared/types/conversation/turn/message";

const { at, attached, conversation, message } = defineProps<{
  at?: number;
  attached: MessageAttachment[];
  conversation: string;
  message: string;
}>();

const sorted = computed(() => Brought.sorted(attached));
</script>

<template>
  <div class="attached" data-region="attached">
    <ConversationAttachedMedia
      v-if="sorted.media.length"
      :conversation="conversation"
      is-attached
      :paths="sorted.media"
    />
    <ConversationAttachedWhole v-for="path in sorted.pages" :key="path" is-wide>
      <MarkdownPage :conversation="conversation" :path="path" />
    </ConversationAttachedWhole>
    <template v-for="(one, place) in sorted.shown" :key="place">
      <ConversationAttachedThread v-if="one.kind === 'thread'" :at="at" :channel="one.channel" :post="one.post" />
      <ConversationAttachedCommand
        v-else-if="one.kind === 'command'"
        :command="one.command"
        :conversation="conversation"
        :message="message"
      />
      <CodeQuote v-else-if="one.kind === 'code'" :code="one.code" :conversation="conversation" :path="one.path" />
      <ConversationAttachedColors v-else-if="one.kind === 'colors'" :domain="one.domain" />
      <ConversationAttachedProjectColor v-else-if="one.kind === 'project-color'" :project="one.project" />
      <ConversationAttachedFaces v-else-if="one.kind === 'faces'" :agent="one.agent" />
      <RoutineAttached v-else :ids="one.ids" />
    </template>
    <div v-if="sorted.opened.length" class="opened">
      <template v-for="(one, place) in sorted.opened" :key="place">
        <ConversationAttachedFile v-if="one.kind === 'file'" :path="one.path" />
        <ConversationAttachedTicket v-else-if="one.kind === 'ticket'" :id="one.id" is-small />
        <ConversationAttachedAgent v-else-if="one.kind === 'agent'" :agent="one.key" is-small />
        <ConversationAttachedLink v-else :title="one.title" :url="one.url" />
      </template>
    </div>
  </div>
</template>

<style scoped>
.attached {
  @apply bubble-parts;
}

.opened {
  @apply flex flex-wrap gap-2;
}

.opened::after {
  @apply h-(--stamp-line,0px) w-(--stamp-width,0px) content-[""];
}

.opened:not(:has(> *)) {
  @apply hidden;
}
</style>
