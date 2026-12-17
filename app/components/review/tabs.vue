<script lang="ts" setup>
import { type Tab, Tabs } from "@cela/design";
import type { ReviewTab } from "~/stores/git/tab";

const review = useReview();
const git = $git();

const tabs = computed((): Tab[] => [
  { count: review.snapshot.value?.files.length ?? 0, id: "ledger", label: "To review" },
  { count: git.workCount, id: "git", label: "Git" },
]);

const tab = computed({
  get: (): string => git.tab,
  set: (next: string) => {
    if (next === "ledger" || next === "git") git.tab = next satisfies ReviewTab;
  },
});
</script>

<template>
  <Tabs v-model="tab" label="Review" :tabs="tabs" />
</template>
