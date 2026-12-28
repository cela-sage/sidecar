<script lang="ts" setup>
import type { ProseWritten } from "~/utils/markdown/keys";

const { isCut = false, value, ...written } = defineProps<Omit<ProseWritten, "above" | "shown"> & { isCut?: boolean }>();

provideMessageParts(() => value);

const pageOf = usePageNames();
const pieces = computed(() =>
  Bubbles.ofTurn({ kind: "message", text: value }, { pageOf, ...filled({ isTyped: written.isTyped }) }),
);
const shown = computed(() => (isCut ? pieces.value.slice(0, 1) : pieces.value));
</script>

<template>
  <div class="pieces">
    <template v-for="(piece, place) in shown" :key="place">
      <ConversationWords
        v-if="piece.kind === 'words'"
        v-bind="written"
        :above="piece.above"
        :data-cut="isCut"
        :shown="isCut ? 1 : undefined"
        :value="piece.text"
      />
      <MarkdownMessage
        v-else-if="piece.kind === 'card' || piece.kind === 'row'"
        v-bind="written"
        :above="piece.above"
        is-framed
        :value="piece.text"
      />
      <ConversationBubblePiece v-else v-bind="written" :piece="piece" />
    </template>
  </div>
</template>

<style scoped>
.pieces {
  @apply flex min-w-0 flex-col gap-2;
}

.pieces > [data-cut="true"] {
  @apply line-clamp-3;
}
</style>
