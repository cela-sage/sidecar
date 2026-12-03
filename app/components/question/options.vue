<script lang="ts" setup>
import { Button } from "@cela/design";
import type { Question } from "~~/shared/types/question";

const { question, picked, isAnswering } = defineProps<{
  question: Question;
  picked?: string;
  isAnswering?: boolean;
}>();
const emit = defineEmits<{ pick: [answer: string] }>();

const LETTERS = "ABCDEFGHIJ";
const chosen = ref<string[]>([]);
const other = ref("");
const typed = computed(() => other.value.trim());

const isOn = (label: string): boolean => (question.multi ? chosen.value.includes(label) : picked === label);

const press = (label: string): void => {
  if (!question.multi) return emit("pick", label);
  chosen.value = isOn(label) ? chosen.value.filter((one) => one !== label) : [...chosen.value, label];
};

const send = (): void => {
  const labels = question.options.map((one) => one.label).filter((label) => chosen.value.includes(label));
  const answer = [...labels, ...(typed.value ? [typed.value] : [])].join(", ");
  if (answer) emit("pick", answer);
};
</script>

<template>
  <div class="question">
    <span v-if="question.header || question.multi" class="header">
      <span v-if="question.header">{{ question.header }}</span>
      <span v-if="question.multi">Pick any</span>
    </span>
    <h3 class="text">{{ question.question }}</h3>
    <div :aria-label="question.question" class="options" role="group">
      <button
        v-for="(option, at) in question.options"
        :key="option.label"
        :aria-pressed="isOn(option.label)"
        class="ink-question__option option"
        :disabled="isAnswering"
        type="button"
        @click="press(option.label)"
      >
        <kbd class="ink-question__letter">{{ LETTERS.charAt(at) }}</kbd>
        <span class="ink-question__text">
          <span>{{ option.label }}</span>
          <span v-if="option.description" class="ink-question__reason">{{ option.description }}</span>
        </span>
      </button>
      <label
        v-if="!question.closed"
        class="ink-question__option other"
        :data-picked="!question.multi && !!typed && picked === typed"
      >
        <kbd class="ink-question__letter">{{ LETTERS.charAt(question.options.length) }}</kbd>
        <input
          v-model="other"
          class="other-input"
          :aria-label="`Your own answer to: ${question.question}`"
          :disabled="isAnswering"
          placeholder="Something else"
          @keydown.enter.prevent="send"
        />
        <Button
          v-if="!question.multi && typed"
          :disabled="isAnswering"
          kbd="↵"
          size="sm"
          variant="primary"
          @click="send"
        >
          Send
        </Button>
      </label>
    </div>
    <Button
      v-if="question.multi"
      class="send"
      :disabled="isAnswering || (!chosen.length && !typed)"
      size="sm"
      variant="primary"
      @click="send"
    >
      Send
    </Button>
  </div>
</template>

<style scoped>
.question {
  @apply flex flex-col gap-1;
}

.header {
  @apply flex items-center gap-2 px-2 ink-text-caption text-ink-secondary;
}

.text {
  @apply m-0 mb-1 px-2 ink-text-subheading text-pretty wrap-break-word whitespace-pre-wrap;
}

.options {
  @apply flex flex-col;
}

.option[aria-pressed="true"],
.other[data-picked="true"] {
  @apply bg-line;
}

.option:disabled {
  @apply cursor-default opacity-60;
}

.other {
  @apply items-center;
}

.other-input {
  @apply min-w-0 flex-1 border-0 bg-transparent p-0 ink-text-body text-ink outline-none placeholder:text-ink-tertiary;
}

.send {
  @apply mx-2 self-start;
}
</style>
