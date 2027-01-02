<script lang="ts" setup>
import type { ProseWritten } from "~/utils/markdown/keys";

const { piece, ...written } = defineProps<Omit<ProseWritten, "above" | "value"> & { piece: BubblePart }>();

const files = computed(() => written.filesOf ?? written.conversation ?? "");
</script>

<template>
  <ConversationAttachedMedia
    v-if="piece.kind === 'media'"
    :conversation="files"
    :is-attached="!piece.isNamed"
    :paths="piece.text.split('\n')"
  />
  <ConversationAttachedWhole v-else-if="piece.kind === 'page'" is-wide>
    <MarkdownPage :conversation="files" :slug="piece.text" />
  </ConversationAttachedWhole>
  <ConversationBubble v-else :wide="piece.isRich">
    <ConversationWords v-if="piece.kind === 'words'" v-bind="written" :above="piece.above" :value="piece.text" />
    <ConversationDrawn v-else v-bind="written" :above="piece.above" :value="piece.text" />
  </ConversationBubble>
</template>
