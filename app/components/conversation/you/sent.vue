<script lang="ts" setup>
import { Button, Quote, type ReactionItem } from "@cela/design";
import type { Cast } from "~/utils/channel/cast";
import { SentPieces } from "~/utils/conversation/sent";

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
  reactions?: ReactionItem[];
  spot?: string;
  text: string;
}>();

const spots = useChatSpots();

const isWhole = ref(false);

const pieces = computed(() =>
  SentPieces.of(text, { isWhole: isWhole.value, spotOf: (quote) => spots?.spotOf(quote) }).map((piece, place, all) => ({
    ...piece,
    words: all.length > 1 ? SentPieces.wordsOf(piece) : text,
    bubble: {
      above: !!place || hasAbove,
      arriving: isArriving,
      below: place < all.length - 1 || hasBelow,
      marked: isMarked,
      reactions: place ? [] : reactions,
      side: "mine" as const,
      tick: isRead ? ("read" as const) : ("sent" as const),
      ...filled({ at }),
    },
  })),
);
</script>

<template>
  <div class="sent">
    <template v-for="(piece, place) in pieces" :key="place">
      <ConversationBubblePiece
        v-if="piece.kind === 'attached'"
        v-bind="piece.bubble"
        :cast="cast"
        class="bubble"
        :conversation="conversation"
        :data-spot="spot"
        is-typed
        :piece="{ above: '', isRich: true, kind: 'attached', text: piece.text }"
      >
        <template v-if="$slots.aside" #aside><slot name="aside" :words="piece.words" /></template>
      </ConversationBubblePiece>
      <ConversationBubble v-else v-bind="piece.bubble" class="bubble" :data-spot="spot">
        <template v-for="(row, nth) in piece.rows" :key="nth">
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
        <template v-if="$slots.aside" #aside><slot name="aside" :words="piece.words" /></template>
      </ConversationBubble>
    </template>
  </div>
</template>

<style scoped>
.sent {
  @apply flex w-full min-w-0 flex-col gap-0.75;
}

.bubble[data-arriving="true"] {
  animation-delay: var(--grown, 0s);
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

.more {
  @apply self-start;
}
</style>
