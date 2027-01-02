<script lang="ts" setup>
import { Syntax } from "@cela/design/syntax";
import type { CodeUse } from "~~/shared/types/code";

const { length, use } = defineProps<{ length: number; use: CodeUse }>();

const SEEN = 46;

const indent = computed(() => use.text.length - use.text.trimStart().length);
const start = computed(() => use.start - indent.value);
// What stands before the name gives way where it would push the name out of sight.
const past = computed(() => Math.max(0, start.value + length - SEEN));
const language = computed(() => Syntax.languageOf(use.path));
</script>

<template>
  <span class="use">
    <span class="row" :style="{ '--length': length, '--past': past, '--start': start }">
      <span class="lit" aria-hidden="true" />
      <CodeSenseText class="code" :language="language" :text="use.text.trim()" />
    </span>
  </span>
</template>

<style scoped>
.use {
  @apply w-104 flex-none truncate text-ink;
}

.row {
  @apply relative ml-[calc(var(--past)*-1ch)] inline-block ink-text-code;
}

.lit {
  @apply absolute inset-y-0 left-[calc(var(--start)*1ch-3px)] w-[calc(var(--length)*1ch+6px)] rounded-sm bg-ink/12;
}

.code {
  @apply relative whitespace-pre;
}
</style>
