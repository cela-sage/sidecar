<script lang="ts" setup>
import type { ProseWritten } from "~/utils/markdown/keys";

defineOptions({ inheritAttrs: false });

const { piece, ...written } = defineProps<Omit<ProseWritten, "above" | "value"> & { piece: Bubble }>();

const files = computed(() => written.filesOf ?? written.conversation ?? "");
</script>

<template>
  <ConversationAttachedMedia
    v-if="piece.kind === 'media'"
    v-bind="$attrs"
    :conversation="files"
    :is-attached="!piece.isNamed"
    :paths="piece.text.split('\n')"
  >
    <template v-if="$slots.aside" #aside><slot name="aside" /></template>
  </ConversationAttachedMedia>
  <ConversationAttachedWhole v-else-if="piece.kind === 'page'" v-bind="$attrs" is-over is-wide>
    <MarkdownPage :conversation="files" :slug="piece.text" />
    <template v-if="$slots.aside" #aside><slot name="aside" /></template>
  </ConversationAttachedWhole>
  <ConversationBubble v-else v-bind="$attrs" :wide="piece.isRich">
    <ConversationWords v-if="piece.kind === 'words'" v-bind="written" :above="piece.above" :value="piece.text" />
    <ConversationDrawn v-else v-bind="written" :above="piece.above" :value="piece.text" />
    <slot name="answers" />
    <template v-if="$slots.aside" #aside><slot name="aside" /></template>
  </ConversationBubble>
</template>
