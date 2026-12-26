<script lang="ts" setup>
import { CutText } from "@cela/design";
import type { GitCommit } from "~~/shared/types/git/log";

const { commits } = defineProps<{ commits: GitCommit[] }>();

const { tab } = $git();
</script>

<template>
  <ul class="commits">
    <li v-for="commit in commits" :key="commit.sha" class="commit">
      <span class="sha ink-text-meta">{{ commit.sha }}</span>
      <CutText class="subject" :text="commit.subject" />
      <span class="when ink-text-caption">{{ When.age(commit.at, tab.now) }}</span>
    </li>
  </ul>
</template>

<style scoped>
.commits {
  @apply m-0 list-none p-0;
}

.commit {
  @apply flex min-h-6.5 items-center gap-2 py-0 pr-2 pl-6.25;
}

.sha {
  @apply flex-none text-ink-secondary;
}

.subject {
  @apply min-w-0 flex-1 truncate ink-text-body;
}

.when {
  @apply flex-none text-ink-tertiary;
}
</style>
