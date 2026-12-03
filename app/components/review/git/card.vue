<script lang="ts" setup>
import type { GitCommitCard } from "~~/shared/types/git";

const { card } = defineProps<{ card: GitCommitCard }>();

const facts = computed(() => [
  { k: "commit", v: card.short },
  { k: "author", v: `${card.author} · ${relativeAge(new Date(card.at).toISOString())} ago` },
  ...(card.branches.length ? [{ k: "in", v: card.branches.slice(0, 3).join(", ") }] : []),
  { k: "origin", v: card.isLocal ? "not on origin yet" : "on origin" },
]);
</script>

<template>
  <div class="card" data-region="review-git-card">
    <div class="subject">{{ card.subject }}</div>
    <div v-if="card.body" class="body">{{ card.body }}</div>
    <div v-for="fact in facts" :key="fact.k" class="fact">
      <span class="k mono-meta">{{ fact.k }}</span>
      <span class="v" :title="fact.v">{{ fact.v }}</span>
    </div>
  </div>
</template>

<style scoped>
.card {
  @apply mb-1.5 flex flex-col gap-1.25 border-b border-b-line px-1.5 pt-0.5 pb-2;
}

.subject {
  @apply ink-text-body-strong font-medium text-pretty;
}

.body {
  @apply ink-text-caption text-pretty whitespace-pre-wrap text-ink-secondary;
}

.fact {
  @apply flex min-w-0 items-baseline gap-2;
}

.k {
  @apply w-14 flex-none text-ink-tertiary normal-case;
}

.v {
  @apply min-w-0 flex-1 truncate ink-text-caption font-mono text-ink;
}
</style>
