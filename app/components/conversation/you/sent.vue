<script lang="ts" setup>
import { Button, Quote, type ReactionItem } from "@cela/design";
import type { Cast } from "~/utils/channel/cast";
import { SentRows } from "~/utils/conversation/sent";

const {
  at,
  cast,
  conversation,
  hasAbove = false,
  hasBelow = false,
  images = [],
  isArriving = false,
  isMarked = false,
  isRead = false,
  media,
  reactions = [],
  spot,
  text,
} = defineProps<{
  at?: number;
  cast: Cast;
  conversation: string;
  hasAbove?: boolean;
  hasBelow?: boolean;
  images?: string[];
  isArriving?: boolean;
  isMarked?: boolean;
  isRead?: boolean;
  media: SentMedia;
  reactions?: ReactionItem[];
  spot?: string;
  text: string;
}>();

const spots = useChatSpots();

const isWhole = ref(false);
const rows = computed(() => SentRows.of(text, { isWhole: isWhole.value, spotOf: (quote) => spots?.spotOf(quote) }));
const isWide = computed(() => rows.value.some(({ kind }) => kind === "attached"));
const isLooked = computed(() => !isWide.value && (!!media.paths.length || !!media.pages.length));
</script>

<template>
  <ConversationBubble
    :above="hasAbove"
    :arriving="isArriving"
    :at="at"
    :below="hasBelow"
    class="bubble"
    :data-looked="isLooked"
    :data-spot="spot"
    :marked="isMarked"
    :reactions="reactions"
    side="mine"
    :tick="isRead ? 'read' : 'sent'"
    :wide="isWide"
  >
    <div class="rows">
      <template v-for="(row, nth) in rows" :key="nth">
        <Quote
          v-if="row.kind === 'quote'"
          class="quote"
          :aria-label="row.spot && 'Go to the message this answers'"
          :linked="!!row.spot"
          @click="row.spot && spots?.jump(row.spot)"
        >
          {{ row.text }}
        </Quote>
        <Button v-else-if="row.kind === 'more'" class="more" size="sm" variant="ghost" @click="isWhole = !isWhole">
          {{ row.text }}
        </Button>
        <ConversationDrawn
          v-else-if="row.kind === 'attached'"
          :cast="cast"
          :conversation="conversation"
          data-kind="attached"
          is-typed
          :value="row.text"
        />
        <ConversationWords
          v-else
          :cast="cast"
          :conversation="conversation"
          :data-kind="row.kind"
          :images="images"
          is-typed
          :value="row.text"
        />
      </template>
      <ConversationAttachedMedia
        v-if="media.paths.length"
        class="media"
        :conversation="conversation"
        is-attached
        :paths="media.paths"
      />
      <ConversationAttachedWhole v-for="path in media.pages" :key="path" class="media" is-wide>
        <MarkdownPage :conversation="conversation" :path="path" />
      </ConversationAttachedWhole>
    </div>
    <template v-if="$slots.aside" #aside><slot name="aside" /></template>
  </ConversationBubble>
</template>

<style scoped>
.bubble[data-arriving="true"] {
  animation-delay: var(--grown, 0s);
}

.bubble[data-looked="true"] {
  @apply looked;
}

.rows {
  @apply bubble-last flex min-w-0 flex-col;
}

.quote {
  @apply whitespace-pre-wrap;
}

.quote:not(:first-child),
[data-kind="after"]:not(:first-child) {
  @apply mt-4;
}

:is([data-kind="note"], [data-kind="answer"]):not(:first-child) {
  @apply mt-2;
}

:is([data-kind="attached"], .media):not(:first-child) {
  @apply mt-3;
}

.more {
  @apply self-start;
}
</style>
