<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { AskedQuestion } from "~/stores/questions";

const { ask } = defineProps<{ ask: AskedQuestion }>();
const questions = $questions();
const terminal = $terminal();
const canLeave = computed(() => !ask.questions.some((one) => one.tool));
</script>

<template>
  <section class="asks ink-question" aria-label="Question" data-region="question">
    <div class="ink-question__kicker">Waiting on your answer</div>
    <QuestionOptions
      v-for="one in ask.questions"
      :key="one.question"
      :is-answering="ask.isAnswering"
      :picked="ask.picks[one.question]"
      :question="one"
      @pick="(answer) => questions.pick({ ref: ask.ref, question: one.question, answer })"
    />
    <div class="ink-question__footer foot">
      <span v-if="ask.isAnswering" class="hint" role="status">Answering it</span>
      <span v-else class="hint">
        {{
          ask.isMissed ? "It didn't reach the question, so answer it in the terminal." : "or answer it in the terminal"
        }}
        <button class="link plain-button focusable" type="button" @click="terminal.attach(ask.key)">Attach</button>
      </span>
      <template v-if="canLeave">
        <Tooltip label="Answers it with a no, and the agent goes on without your pick">
          <button
            class="link plain-button focusable"
            :disabled="ask.isAnswering"
            type="button"
            @click="questions.reject(ask.ref)"
          >
            Reject
          </button>
        </Tooltip>
        <Tooltip label="Takes the card away, and the agent hears the question was dismissed">
          <button
            class="link plain-button focusable"
            :disabled="ask.isAnswering"
            type="button"
            @click="questions.dismiss(ask.ref)"
          >
            Close
          </button>
        </Tooltip>
      </template>
    </div>
  </section>
</template>

<style scoped>
.foot {
  @apply flex items-center gap-2;
}

.hint {
  @apply min-w-0 flex-1;
}

.link {
  @apply flex-none border-0 bg-transparent px-1 ink-text-caption text-ink-secondary underline underline-offset-3 hover:text-ink disabled:opacity-60;
}
</style>
