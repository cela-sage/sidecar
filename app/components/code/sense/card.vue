<script lang="ts" setup>
import { Button } from "@cela/design";
import type { CodeMistake, CodeName } from "~~/shared/types/code";

const { canFix, fixer, isReading, known, mistake } = defineProps<{
  canFix: boolean;
  isReading: boolean;
  fixer?: string;
  known?: CodeName;
  mistake?: CodeMistake;
}>();
const emit = defineEmits<{ fix: [] }>();

const QUOTED = /'([^']+)'/;

const lines = computed(() => mistake?.words.split("\n").map((line) => line.trim()) ?? []);
const reasons = computed(() => [lines.value[0], lines.value.length > 1 ? lines.value.at(-1) : undefined]);
const partsOf = (line = ""): { isName: boolean; text: string }[] =>
  line.split(QUOTED).map((text, index) => ({ isName: index % 2 === 1, text }));
</script>

<template>
  <div class="card ink-float" data-region="code-sense">
    <p v-if="isReading" class="reading">Reading the project</p>
    <div v-if="mistake" class="mistake">
      <p v-for="(reason, index) in reasons.filter(Boolean)" :key="index" class="reason">
        <template v-for="(part, at) in partsOf(reason)" :key="at">
          <code v-if="part.isName">{{ part.text }}</code>
          <template v-else>{{ part.text }}</template>
        </template>
      </p>
      <Button v-if="canFix" kbd="⌘K" size="sm" @click="emit('fix')" @mousedown.prevent>
        {{ fixer ? `Ask ${fixer}` : "Fix" }}
      </Button>
    </div>
    <div v-if="known" class="known">
      <CodeSenseText class="code" :language="known.language" :text="known.code" />
      <p v-if="known.words" class="words">{{ known.words }}</p>
    </div>
  </div>
</template>

<style scoped>
.card {
  @apply my-1 flex max-h-80 w-max max-w-160 scrollbar-thin flex-col gap-3 overflow-y-auto px-4 py-3 ink-text-body font-sans text-ink select-text;
}

.reading {
  @apply m-0 ink-breathe text-ink-secondary;
}

.mistake {
  @apply flex flex-col items-start gap-2;
}

.reason {
  @apply m-0 text-pretty break-words;
}

.reason + .reason {
  @apply text-ink-secondary;
}

.reason code {
  @apply ink-text-code text-code-function;
}

.mistake + .known {
  @apply border-t border-t-line pt-3;
}

.code {
  @apply block break-words;
}

.words {
  @apply m-0 mt-1 text-pretty whitespace-pre-line text-ink-secondary;
}
</style>
