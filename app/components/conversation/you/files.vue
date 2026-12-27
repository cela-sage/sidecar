<script lang="ts" setup>
import type { BubbleTick } from "~/components/conversation/bubble/index.vue";

const {
  at,
  conversation,
  hasAbove = false,
  hasBelow = false,
  pages,
  paths,
  tick,
} = defineProps<{
  at: number;
  conversation: string;
  hasAbove?: boolean;
  hasBelow?: boolean;
  pages: string[];
  paths: string[];
  tick: BubbleTick;
}>();
</script>

<template>
  <div class="files">
    <ConversationAttachedMedia
      v-if="paths.length"
      :above="hasAbove"
      :at="at"
      :below="!!pages.length || hasBelow"
      :conversation="conversation"
      is-attached
      :paths="paths"
      side="mine"
      :tick="tick"
    />
    <ConversationAttachedWhole
      v-for="(path, place) in pages"
      :key="path"
      :above="place > 0 || !!paths.length || hasAbove"
      :at="at"
      :below="place < pages.length - 1 || hasBelow"
      is-over
      is-wide
      side="mine"
      :tick="tick"
    >
      <MarkdownPage :conversation="conversation" :path="path" />
    </ConversationAttachedWhole>
  </div>
</template>

<style scoped>
.files {
  @apply flex w-full flex-col gap-0.75;
}
</style>
