<script lang="ts" setup>
import { Button, QuestionOption } from "@cela/design";
import type { Question } from "~~/shared/types/question";

const {
  isBare = false,
  question,
  picked,
  isAnswering,
} = defineProps<{
  /** The question is already said above its options. */
  isBare?: boolean;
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
    <span v-if="!isBare && (question.header || question.multi)" class="header">
      <span v-if="question.header">{{ question.header }}</span>
      <span v-if="question.multi">Pick any</span>
    </span>
    <h3 v-if="!isBare" class="text">{{ question.question }}</h3>
    <div :aria-label="question.question" class="options" role="group">
      <QuestionOption
        v-for="(option, at) in question.options"
        :key="option.label"
        :disabled="isAnswering"
        :label="option.label"
        :letter="LETTERS.charAt(at)"
        :pressed="isOn(option.label)"
        :reason="option.description"
        @click="press(option.label)"
      />
      <QuestionOption
        v-if="!question.closed"
        :letter="LETTERS.charAt(question.options.length)"
        :pressed="!question.multi && !!typed && picked === typed"
      >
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
      </QuestionOption>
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

.other-input {
  @apply min-w-0 flex-1 border-0 bg-transparent p-0 ink-text-body text-ink outline-none placeholder:text-ink-tertiary;
}

.send {
  @apply mx-2 self-start;
}
</style>
