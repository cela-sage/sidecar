<script lang="ts" setup>
import { Button, Icon } from "@cela/design";
import type { ShownQuestion } from "~/utils/question/answer";

const {
  by,
  isAnswering = false,
  isBare = false,
  picked,
  question,
} = defineProps<{
  by?: string;
  isAnswering?: boolean;
  isBare?: boolean;
  picked?: string;
  question: ShownQuestion;
}>();
const emit = defineEmits<{ pick: [answer: string, from?: Element] }>();

const names = $names();
const chosen = ref<string[]>([]);
const other = ref("");
const typed = computed(() => other.value.trim());

const lit = computed(() => picked ?? (by && !isAnswering ? question.options[0]?.label : undefined));

const isOn = (label: string): boolean => (question.multi ? chosen.value.includes(label) : picked === label);

const press = (label: string, { currentTarget }: MouseEvent): void => {
  if (!question.multi) return emit("pick", label, currentTarget instanceof Element ? currentTarget : undefined);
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
    <h3 v-if="!isBare" class="text">{{ names.named(question.question) }}</h3>
    <div :aria-label="question.question" class="options" role="group">
      <QuestionRow
        v-for="(option, at) in question.options"
        :key="option.label"
        :aria-pressed="isOn(option.label)"
        :description="option.description ?? option.reason"
        :disabled="isAnswering"
        :is-danger="option.tone === 'danger'"
        :is-main="!question.multi && lit === option.label"
        :is-multi="question.multi"
        :is-picked="isOn(option.label)"
        :label="option.label"
        :lines="option.lines"
        :mark="by && !at ? `${by}'s pick` : undefined"
        @click="press(option.label, $event)"
      />
      <label v-if="!question.closed" class="other">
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
        <Icon v-if="!question.multi && typed && picked === typed" name="check" />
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
  @apply flex flex-col gap-2;
}

.header {
  @apply flex items-center gap-2 px-2 ink-text-caption text-ink-secondary;
}

.text {
  @apply m-0 mb-1 px-2 ink-text-subheading text-pretty wrap-break-word whitespace-pre-wrap;
}

.options {
  @apply flex flex-col gap-2;
}

.other {
  @apply flex min-h-10 items-center gap-2 rounded-full bg-(--ink-fill,var(--surface-raised)) py-1 pr-1.5 pl-4;
}

.other-input {
  @apply min-h-5 min-w-0 flex-1 border-0 bg-transparent p-0 ink-text-body text-ink outline-none placeholder:text-ink-tertiary;
}

.send {
  @apply self-start;
}
</style>
