<script lang="ts" setup>
import { Bubble, Button, Icon, type ReactionItem } from "@cela/design";
import type { ImagePart } from "~~/shared/utils/pasted-images";

interface SentRow {
  kind: "lead" | "quote" | "note" | "more" | "after" | "answer";
  /** The bubble a quote came from. */
  spot?: string;
  text: string;
}

const SHOWN = 2;

const {
  hasAbove = false,
  hasBelow = false,
  images = [],
  isMarked = false,
  isRead = false,
  reactions = [],
  spot,
  text,
} = defineProps<{
  hasAbove?: boolean;
  hasBelow?: boolean;
  images?: string[];
  isMarked?: boolean;
  isRead?: boolean;
  reactions?: ReactionItem[];
  spot?: string;
  text: string;
}>();

const spots = useChatSpots();

const isWhole = ref(false);

const pairsOf = (notes: QuoteNote[]): SentRow[] =>
  notes.flatMap(({ quote, note }): SentRow[] => [
    { kind: "quote", spot: spots?.spotOf(quote), text: quote },
    ...(note ? [{ kind: "note" as const, text: note }] : []),
  ]);

const rows = computed((): SentRow[] => {
  const { lead, notes, after } = QuoteNotes.parse(text);
  const isFolded = notes.length > SHOWN;
  return [
    ...(lead ? [{ kind: "lead" as const, text: lead }] : []),
    ...pairsOf(isFolded && !isWhole.value ? notes.slice(0, SHOWN) : notes),
    ...(isFolded ? [{ kind: "more" as const, text: isWhole.value ? "Show less" : "Show more" }] : []),
    ...(after ? [{ kind: notes.at(-1)?.note ? ("after" as const) : ("answer" as const), text: after }] : []),
  ];
});

const partsOf = (words: string): (ImagePart & { path?: string })[] =>
  PastedImages.partsOf(words).map((part) =>
    part.kind === "text" ? part : { ...part, path: images.find((path) => PastedImages.numberOf(path) === part.number) },
  );
</script>

<template>
  <Bubble
    class="bubble"
    :above="hasAbove"
    :below="hasBelow"
    :data-spot="spot"
    :marked="isMarked"
    :reactions="reactions"
    side="mine"
  >
    <template v-for="(row, at) in rows" :key="at">
      <button
        v-if="row.kind === 'quote' && row.spot"
        class="quote plain-button focusable"
        aria-label="Go to the message this answers"
        type="button"
        @click="spots?.jump(row.spot)"
      >
        {{ row.text }}
      </button>
      <blockquote v-else-if="row.kind === 'quote'" class="quote">{{ row.text }}</blockquote>
      <Button v-else-if="row.kind === 'more'" class="more" size="sm" variant="ghost" @click="isWhole = !isWhole">
        {{ row.text }}
      </Button>
      <p v-else class="words" :data-kind="row.kind">
        <template v-for="(part, place) in partsOf(row.text)" :key="place"
          ><ConversationYouImageRef v-if="part.kind === 'image'" :number="part.number" :path="part.path" /><template
            v-else
            >{{ part.text }}</template
          ></template
        ><span
          v-if="at === rows.length - 1"
          class="tick"
          role="img"
          :aria-label="isRead ? 'Read' : 'Sent'"
          :data-read="isRead"
          ><Icon :name="isRead ? 'checks' : 'check'"
        /></span>
      </p>
    </template>
    <template v-if="$slots.aside" #aside>
      <ConversationBeside :spot="spot"><slot name="aside" /></ConversationBeside>
    </template>
  </Bubble>
</template>

<style scoped>
.bubble {
  @apply whitespace-pre-wrap;
}

.words {
  @apply m-0;
}

.tick {
  @apply ml-1.5 inline-block align-[-3px] text-ink-tertiary;
}

.tick[data-read="true"] {
  color: var(--ink-who, var(--ink-secondary));
}

.quote {
  @apply quote text-left;
}

.quote:not(:first-child),
.words[data-kind="after"] {
  @apply mt-3;
}

.words:is([data-kind="note"], [data-kind="answer"]) {
  @apply mt-1.5;
}

.more {
  @apply self-start;
}
</style>
