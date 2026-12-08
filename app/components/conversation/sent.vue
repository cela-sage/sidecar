<script lang="ts" setup>
import type { ImagePart } from "~~/shared/utils/pasted-images";
import type { QuoteNote } from "~/utils/composer";

interface SentRow {
  kind: "lead" | "quote" | "note" | "more" | "after";
  text: string;
}

const SHOWN = 2;

const { text, images = [] } = defineProps<{ text: string; images?: string[] }>();

const isWhole = ref(false);

const pairsOf = (notes: QuoteNote[]): SentRow[] =>
  notes.flatMap(({ quote, note }): SentRow[] => [
    { kind: "quote", text: quote },
    ...(note ? [{ kind: "note" as const, text: note }] : []),
  ]);

const rows = computed((): SentRow[] => {
  const { lead, notes, after } = QuoteNotes.parse(text);
  const isFolded = notes.length > SHOWN;
  return [
    ...(lead ? [{ kind: "lead" as const, text: lead }] : []),
    ...pairsOf(isFolded && !isWhole.value ? notes.slice(0, SHOWN) : notes),
    ...(isFolded ? [{ kind: "more" as const, text: isWhole.value ? "Show less" : "Show more" }] : []),
    ...(after ? [{ kind: "after" as const, text: after }] : []),
  ];
});

const partsOf = (words: string): (ImagePart & { path?: string })[] =>
  PastedImages.partsOf(words).map((part) =>
    part.kind === "text" ? part : { ...part, path: images.find((path) => PastedImages.numberOf(path) === part.number) },
  );
</script>

<template>
  <div class="bubble">
    <template v-for="(row, at) in rows" :key="at">
      <blockquote v-if="row.kind === 'quote'" class="quote">{{ row.text }}</blockquote>
      <button
        v-else-if="row.kind === 'more'"
        class="more plain-button focusable"
        type="button"
        @click="isWhole = !isWhole"
      >
        {{ row.text }}
      </button>
      <p v-else class="words" :data-kind="row.kind">
        <template v-for="(part, place) in partsOf(row.text)" :key="place"
          ><ConversationImageRef v-if="part.kind === 'image'" :number="part.number" :path="part.path" /><template
            v-else
            >{{ part.text }}</template
          ></template
        >
      </p>
    </template>
  </div>
</template>

<style scoped>
.bubble {
  @apply flex max-w-[min(--spacing(130),100%)] flex-col rounded-xl bg-surface-raised px-3.5 py-2.25 ink-text-body text-pretty wrap-anywhere whitespace-pre-wrap;
}

.words,
.quote {
  @apply m-0;
}

.quote {
  @apply border-l-3 border-l-line-strong pl-3 text-ink-secondary;
}

.quote:not(:first-child),
.words[data-kind="after"] {
  @apply mt-3;
}

.words[data-kind="note"] {
  @apply mt-1.5;
}

.more {
  @apply mt-2.5 self-start border-0 bg-transparent p-0 ink-text-meta whitespace-normal text-ink-secondary transition-colors duration-quick ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .more:hover {
    @apply text-ink;
  }
}
</style>
