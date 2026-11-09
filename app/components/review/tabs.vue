<script lang="ts" setup>
import type { ReviewTab } from "~/stores/git";

const review = useReview();
const git = $git();

const options = computed<{ count: number; hint: string; label: string; value: ReviewTab }[]>(() => [
  {
    count: review.snapshot.value?.files.length ?? 0,
    hint: "What Claude changed in this conversation",
    label: "To review",
    value: "ledger",
  },
  { count: git.workCount, hint: "The repo as git sees it", label: "Git", value: "git" },
]);
</script>

<template>
  <UiSegmented v-model="git.tab" :options="options" />
</template>
