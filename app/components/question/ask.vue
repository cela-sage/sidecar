<script lang="ts" setup>
import type { AskedQuestion } from "~/stores/questions";

const { ask } = defineProps<{ ask: AskedQuestion }>();
const questions = $questions();
const terminal = $terminal();
const canLeave = computed(() => !ask.questions.some((one) => one.tool));
</script>

<template>
  <div class="asks" data-region="question">
    <span class="eyebrow mono-meta"><span class="eyebrow-dot dot" />Waiting on your answer</span>
    <QuestionOptions
      v-for="one in ask.questions"
      :key="one.question"
      :is-answering="ask.isAnswering"
      :picked="ask.picks[one.question]"
      :question="one"
      @pick="(answer) => questions.pick({ ref: ask.ref, question: one.question, answer })"
    />
    <div class="foot">
      <span v-if="ask.isAnswering" class="hint" role="status">Answering it</span>
      <span v-else class="hint">
        {{
          ask.isMissed ? "It didn't reach the question, so answer it in the terminal." : "or answer it in the terminal"
        }}
        <button
          class="link plain-button focusable"
          data-tip="Attach in your terminal"
          type="button"
          @click="terminal.attach(ask.key)"
        >
          Attach
        </button>
      </span>
      <template v-if="canLeave">
        <button
          class="link plain-button focusable"
          data-tip="Answers it with a no, and the agent goes on without your pick"
          :disabled="ask.isAnswering"
          type="button"
          @click="questions.reject(ask.ref)"
        >
          Reject
        </button>
        <button
          class="link plain-button focusable"
          data-tip="Takes the card away, and the agent hears the question was dismissed"
          :disabled="ask.isAnswering"
          type="button"
          @click="questions.dismiss(ask.ref)"
        >
          Close
        </button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.asks {
  @apply flex flex-col gap-2 rounded-xl bg-surface-raised p-3;
}

.eyebrow {
  @apply flex items-center gap-1.5 font-medium text-ink;
}

.eyebrow-dot {
  @apply size-1.75 bg-ink-secondary;
}

.foot {
  @apply flex items-center gap-2;
}

.hint {
  @apply min-w-0 flex-1 ink-text-caption text-ink-secondary;
}

.link {
  @apply flex-none border-0 bg-transparent px-1 ink-text-caption font-medium text-ink-secondary underline underline-offset-3 disabled:opacity-60;
}
</style>
