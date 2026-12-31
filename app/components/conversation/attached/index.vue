<script lang="ts" setup>
import { partition } from "es-toolkit";
import type { MessageAttachment } from "~~/shared/types/conversation/turn/message";

type Attached = MessageAttachment | { kind: "media"; paths: string[] };

const {
  at,
  attached,
  conversation,
  hasAbove = false,
  hasBelow = false,
  isArriving = false,
  message,
} = defineProps<{
  at?: number;
  attached: MessageAttachment[];
  conversation: string;
  hasAbove?: boolean;
  hasBelow?: boolean;
  isArriving?: boolean;
  message: string;
}>();

const MEDIA = new Set<FileKind | undefined>(["audio", "image", "video"]);

const isMedia = (one: MessageAttachment): one is Extract<MessageAttachment, { kind: "file" }> =>
  one.kind === "file" && MEDIA.has(FileKind.of(one.path));

const shown = computed((): Attached[] => {
  const [media, others] = partition(attached, isMedia);
  return [...(media.length ? [{ kind: "media" as const, paths: media.map(({ path }) => path) }] : []), ...others];
});

const lineOf = (place: number): { above: boolean; arriving: boolean; at?: number; below: boolean } => ({
  above: place > 0 || hasAbove,
  arriving: isArriving,
  below: place < shown.value.length - 1 || hasBelow,
  ...filled({ at }),
});
</script>

<template>
  <div class="attached" data-region="attached">
    <template v-for="(one, place) in shown" :key="place">
      <ConversationAttachedMedia
        v-if="one.kind === 'media'"
        v-bind="lineOf(place)"
        :conversation="conversation"
        :paths="one.paths"
      />
      <ConversationAttachedWhole
        v-else-if="one.kind === 'file' && FileKind.of(one.path) === 'page'"
        v-bind="lineOf(place)"
        is-over
        is-wide
      >
        <MarkdownPage :conversation="conversation" :path="one.path" />
      </ConversationAttachedWhole>
      <ConversationAttachedFile v-else-if="one.kind === 'file'" v-bind="lineOf(place)" :path="one.path" />
      <ConversationAttachedThread
        v-else-if="one.kind === 'thread'"
        v-bind="lineOf(place)"
        :channel="one.channel"
        :post="one.post"
      />
      <ConversationAttachedTicket v-else-if="one.kind === 'ticket'" v-bind="lineOf(place)" :id="one.id" />
      <ConversationAttachedCommand
        v-else-if="one.kind === 'command'"
        v-bind="lineOf(place)"
        :command="one.command"
        :conversation="conversation"
        :message="message"
      />
      <ConversationAttachedAgent v-else-if="one.kind === 'agent'" v-bind="lineOf(place)" :agent="one.key" />
      <ConversationAttachedColors v-else-if="one.kind === 'colors'" v-bind="lineOf(place)" :domain="one.domain" />
      <ConversationAttachedProjectColor
        v-else-if="one.kind === 'project-color'"
        v-bind="lineOf(place)"
        :project="one.project"
      />
      <ConversationAttachedFaces v-else-if="one.kind === 'faces'" v-bind="lineOf(place)" :agent="one.agent" />
      <RoutineAttached v-else-if="one.kind === 'coming'" v-bind="lineOf(place)" :ids="one.ids" />
      <ConversationAttachedLink v-else v-bind="lineOf(place)" :title="one.title" :url="one.url" />
    </template>
  </div>
</template>

<style scoped>
.attached {
  @apply flex w-full min-w-0 flex-col gap-0.75;
}
</style>
