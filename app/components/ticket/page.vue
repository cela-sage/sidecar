<script lang="ts" setup>
import { Icon } from "@cela/design";
import { useElementSize } from "@vueuse/core";
import type { TicketPageText } from "~/utils/ticket/body";

const SHORT = 360;

const { page } = defineProps<{ page: TicketPageText }>();
const emit = defineEmits<{ drawn: []; open: [] }>();

const text = useTemplateRef<HTMLElement>("text");
const { height } = useElementSize(text);
const isCut = computed(() => height.value > SHORT);

watch(height, (tall) => {
  if (tall) emit("drawn");
});

// A link in it goes where it goes, and words picked in it are for copying.
const press = ({ target }: MouseEvent): void => {
  if (target instanceof Element && target.closest("a, button, summary, input")) return;
  if (getSelection()?.isCollapsed ?? true) emit("open");
};
</script>

<template>
  <section
    class="page"
    aria-label="What it asks for"
    data-region="ticket-page"
    :data-cut="isCut"
    :data-more="isCut || page.hasDrawing"
    @click="press"
  >
    <div class="shown">
      <div ref="text"><MarkdownMessage class="text" :value="page.text" /></div>
    </div>
    <button class="open plain-button focusable" type="button" @click="emit('open')">
      Read it all
      <Icon class="turn" name="chevronRight" />
    </button>
  </section>
</template>

<style scoped>
.page {
  @apply relative cursor-pointer rounded-xl bg-surface-raised px-6 py-5.5 transition-colors duration-quick ease-out [--ink-fill:var(--surface)];
}

.page:hover {
  @apply bg-line/70;
}

.text {
  --prose-gap: --spacing(1.5);
  @apply ink-text-body-lg text-ink-secondary;
}

.text :deep(:is(h1, h2, h3, h4)) {
  @apply mt-6 mb-0 ink-text-body-lg font-medium text-ink;
}

.text :deep(.comark-content > :first-child) {
  @apply mt-0;
}

.page[data-cut="true"] .shown {
  @apply max-h-38 overflow-hidden;
  mask: linear-gradient(#000 45%, transparent);
}

/* A short one says it all, so its button only shows to whoever comes to it by key. */
.open {
  @apply sr-only;
}

.open:focus-visible,
.page[data-more="true"] .open {
  @apply not-sr-only -mx-2 mt-2 -mb-1.5 inline-flex h-8 items-center gap-1 rounded-full px-2 ink-text-body text-ink;
}

.turn {
  @apply text-ink-tertiary transition-transform duration-quick ease-out;
}

.page:hover .turn {
  @apply translate-x-0.5;
}
</style>
