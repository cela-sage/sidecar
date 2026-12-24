<script lang="ts" setup>
import { Button, ErrorLine } from "@cela/design";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import type { ReviewNote } from "~/stores/review";

const { note } = defineProps<{ note: ReviewNote }>();

const review = $review();

const says = computed(() => {
  if (note.kind === "failure") return undefined;
  if (note.kind === "committed") return { title: "Already committed", about: "Undo adds a commit that takes it back" };
  const { mixedWith = [] } = review.files.find(({ path }) => path === note.paths[0]) ?? {};
  return { title: Review.mixed(mixedWith), about: "Undo takes back both" };
});

useShortcuts({}, { dismiss: () => review.dismiss(), layer: Layer.Surface });
</script>

<template>
  <template v-if="says">
    <span class="title">{{ says.title }}</span>
    <span class="about">{{ says.about }}</span>
    <Button size="sm" variant="ghost" @click="review.dismiss()">Cancel</Button>
    <Button :disabled="review.isActing" size="sm" variant="primary" @click="review.confirm()">Undo</Button>
  </template>
  <template v-else-if="note.kind === 'failure'">
    <ErrorLine class="failure" :text="note.text" />
    <Button size="sm" variant="ghost" @click="review.dismiss()">OK</Button>
  </template>
</template>

<style scoped>
.title {
  @apply flex-none ink-text-small-strong;
}

.about {
  @apply min-w-0 flex-1 truncate ink-text-small text-ink-secondary;
}

.failure {
  @apply min-w-0 flex-1;
}
</style>
