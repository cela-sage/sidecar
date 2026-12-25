<script lang="ts" setup>
import { Button } from "@cela/design";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const { name } = defineProps<{ name: string }>();
const emit = defineEmits<{ close: [] }>();

const review = $review();

const byPath = computed(() => new Map(review.files.map((row) => [row.path, row])));
const paths = computed(() =>
  [...new Set([...byPath.value.keys(), ...review.undone])].toSorted((a, b) => a.localeCompare(b)),
);
const note = computed(() => (review.note?.where === "list" ? review.note : undefined));
const asked = computed(() => (note.value && note.value.kind !== "failure" ? note.value.paths : []));
const title = computed(() => {
  const count = review.files.length;
  if (review.isWorking) return `${plural(count, "file")} so far`;
  return count ? `${plural(count, "file")} to review` : "Nothing left to review";
});
const all = computed(() => review.files.map(({ path }) => path));

useShortcuts({}, { dismiss: () => emit("close"), layer: Layer.Surface });
</script>

<template>
  <section :aria-label="title" class="card" data-region="review-list">
    <header class="head">
      <ReviewNote v-if="note" :note="note" />
      <template v-else>
        <span class="title">{{ title }}</span>
        <span v-if="review.isWorking" class="about">Keep or undo once {{ name }} is done</span>
        <span class="acts">
          <template v-if="!review.isWorking && all.length">
            <button
              class="act plain-button focusable"
              :disabled="review.isActing"
              type="button"
              @click="review.undo(all, 'list')"
            >
              Undo all
            </button>
            <button
              class="act plain-button focusable"
              :disabled="review.isActing"
              type="button"
              @click="review.keep(all, 'list')"
            >
              Keep all
            </button>
          </template>
          <Button
            v-if="all.length && !review.isShown"
            size="sm"
            :variant="review.isWorking ? 'secondary' : 'primary'"
            @click="review.open()"
          >
            {{ review.isWorking ? "Look" : "Review" }}
          </Button>
        </span>
      </template>
    </header>
    <ul class="rows">
      <ReviewRow
        v-for="path in paths"
        :key="path"
        :is-asked="asked.includes(path)"
        :is-current="review.isShown && review.row?.path === path"
        :path="path"
        :row="byPath.get(path)"
      />
    </ul>
  </section>
</template>

<style scoped>
.card {
  @apply mb-2 flex max-h-[50vh] flex-col overflow-hidden rounded-bubble bg-surface-raised [--ink-fill:var(--surface)];
}

.head {
  @apply flex h-12 flex-none items-center gap-3 pr-2.5 pl-4;
}

.title {
  @apply flex-none ink-text-small-strong;
}

.about {
  @apply min-w-0 truncate ink-text-small text-ink-secondary;
}

.acts {
  @apply ml-auto flex flex-none items-center gap-3.5;
}

.act {
  @apply border-0 bg-transparent p-0 ink-text-small text-ink-secondary transition-colors duration-quick ease-out;
}

.act:hover {
  @apply text-ink;
}

.act:last-child {
  @apply pr-1.5;
}

.rows {
  @apply m-0 min-h-0 scrollbar-thin list-none overflow-y-auto px-2 pt-0 pb-2;
}
</style>
