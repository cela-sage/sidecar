<script lang="ts" setup>
import { Button, ErrorLine, Tooltip } from "@cela/design";
import type { AskedQuestion } from "~/stores/question";

const { ask } = defineProps<{ ask: AskedQuestion }>();
const questions = $questions();
const { attach, tip } = useAttach();
const canLeave = computed(() => !ask.questions.some((one) => one.tool));
const closeFailure = ref<string>();

const close = async (): Promise<void> => {
  closeFailure.value = undefined;
  closeFailure.value = await questions.dismiss(ask.ref);
};
</script>

<template>
  <section class="ink-question" aria-label="Question" data-region="question">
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
        <Tooltip :label="tip">
          <Button size="sm" variant="ghost" @click="attach(ask.key)">Attach</Button>
        </Tooltip>
      </span>
      <template v-if="canLeave">
        <Tooltip label="Answers it with a no, and the agent goes on without your pick">
          <Button :disabled="ask.isAnswering" size="sm" variant="ghost" @click="questions.reject(ask.ref)"
            >Reject</Button
          >
        </Tooltip>
        <Tooltip label="Takes the card away, and the agent hears the question was dismissed">
          <Button :disabled="ask.isAnswering" size="sm" variant="ghost" @click="close">Close</Button>
        </Tooltip>
      </template>
    </div>
    <ErrorLine v-if="closeFailure" class="close-failed" :text="closeFailure" />
  </section>
</template>

<style scoped>
.foot {
  @apply flex items-center gap-2;
}

.hint {
  @apply min-w-0 flex-1;
}

.close-failed {
  @apply mt-2;
}
</style>
