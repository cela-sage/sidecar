<script lang="ts" setup>
import { useEventListener } from "@vueuse/core";
import type { CommentOffer } from "~/composables/useChrome";
import { selectionIn } from "~~/lib/web/page/blocks";

const { path, state } = defineProps<{ path: string; state: DiffState }>();

const chrome = useChrome();
const list = useTemplateRef<HTMLElement>("list");
const rows = computed(() => (state.kind === "changed" ? state.rows : []));
const note = computed(() => Diff.stateNote(state));
const lang = computed(() => Syntax.languageOf(path));
const highlighted = useHighlightedRows(rows, lang);

let offered: CommentOffer | undefined;

const withdraw = (): void => {
  chrome.comment.withdraw(offered);
  offered = undefined;
};

// A past version has nowhere to show an answer, so the chip offers a note for the session.
const offer = (): void => {
  withdraw();
  const selection = selectionIn(document);
  if (!selection?.block || !list.value?.contains(selection.block)) return;
  offered = {
    end: selection.end,
    spot: {
      excerpt: selection.quote,
      file: path,
      kind: "selection",
      label: basename(path),
      quote: selection.quote,
      tell: `About this version's diff of ${path}:`,
    },
  };
  chrome.comment.offer(offered);
};

const onRelease = (): void => {
  requestAnimationFrame(offer);
};

const onScroll = (): void => {
  if (offered) offer();
};

useEventListener(document, "selectionchange", () => {
  if (offered && document.getSelection()?.isCollapsed !== false) withdraw();
});
onBeforeUnmount(withdraw);
</script>

<template>
  <div class="diff">
    <div v-if="rows.length" ref="list" class="rows" @keyup="offer" @pointerup="onRelease" @scroll.passive="onScroll">
      <p v-for="(row, index) in rows" :key="index" class="row" :data-kind="row.kind">
        <span class="mark" aria-hidden="true" />
        <span class="code" v-html="highlighted[index] ?? ''" />
      </p>
    </div>

    <UiSurface v-if="note?.tone === 'loud'" class="loud" pad="xs" tone="warning" variant="banner">
      {{ note.text }}
    </UiSurface>
    <p v-else-if="note" class="note">{{ note.text }}</p>
  </div>
</template>

<style scoped>
.diff {
  @apply overflow-hidden rounded-lg border border-line bg-surface;
}

.rows {
  @apply flex max-h-(--transcript-max-h) scrollbar-thin flex-col overflow-y-auto px-0 py-1.5;
}

.row {
  @apply m-0 grid grid-cols-[22px_minmax(0,1fr)] gap-2 py-px pr-3 pl-0;
}

.mark {
  @apply text-center font-mono ink-text-caption font-medium leading-relaxed;
}

.code {
  @apply min-w-0 font-mono ink-text-caption leading-relaxed break-normal wrap-anywhere whitespace-pre-wrap;
}

.row[data-kind="add"] {
  @apply bg-surface-raised;
}

.row[data-kind="add"] .mark {
  @apply text-success;
}

.row[data-kind="add"] .mark::before {
  @apply content-['+'];
}

.row[data-kind="remove"] {
  @apply bg-surface-raised;
}

.row[data-kind="remove"] .mark {
  @apply text-danger;
}

.row[data-kind="remove"] .mark::before {
  @apply content-['−'];
}

.row[data-kind="context"] .code {
  @apply text-ink-secondary;
}

.row[data-kind="hunk"] {
  @apply mt-1 border-t border-t-border pt-1;
}

.row[data-kind="hunk"] .code {
  @apply ink-text-caption text-ink-tertiary;
}

.loud {
  @apply m-2 ink-text-small font-medium;
}

.note {
  @apply m-0 px-3 py-2.5 ink-text-meta leading-normal text-ink-secondary;
}
</style>
