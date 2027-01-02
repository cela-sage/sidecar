<script lang="ts" setup>
import { CutText } from "@cela/design";
import type { GitCommitCard } from "~~/shared/types/git/log";

const { card } = defineProps<{ card: GitCommitCard }>();

const { tab } = $git();

const facts = computed(() => [
  { k: "commit", v: card.short },
  { k: "author", v: `${card.maker?.face.name ?? card.author} · ${When.age(card.at, tab.now)}` },
  ...(card.branches.length ? [{ k: "in", v: card.branches.slice(0, 3).join(", ") }] : []),
  { k: "origin", v: card.isLocal ? "not on origin yet" : "on origin" },
]);
</script>

<template>
  <div class="card" data-region="review-git-card">
    <div class="subject">{{ card.subject }}</div>
    <div v-if="card.body" class="body">{{ card.body }}</div>
    <div v-for="fact in facts" :key="fact.k" class="fact">
      <span class="k ink-text-caption">{{ fact.k }}</span>
      <CutText class="v" :text="fact.v" />
    </div>
  </div>
</template>

<style scoped>
.card {
  @apply mb-1.5 flex flex-col gap-1.25 border-b border-b-line px-1.5 pt-0.5 pb-2;
}

.subject {
  @apply ink-text-body-strong text-pretty;
}

.body {
  @apply ink-text-caption text-pretty whitespace-pre-wrap text-ink-secondary;
}

.fact {
  @apply flex min-w-0 items-baseline gap-2;
}

.k {
  @apply w-14 flex-none text-ink-tertiary;
}

.v {
  @apply min-w-0 flex-1 truncate ink-text-caption font-mono text-ink;
}
</style>
