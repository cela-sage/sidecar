<script lang="ts" setup>
import { ErrorLine } from "@cela/design";
import type { PressOther } from "~~/shared/types/press";
import type { PressPick } from "~/utils/press";
import { HelperSays } from "~/utils/helper/says";

const { asker, isBusy, isOpen, other } = defineProps<{
  asker: string;
  isBusy: boolean;
  isOpen: boolean;
  other: PressOther;
}>();
const emit = defineEmits<{ pick: [pick: PressPick, from: Element] }>();

const names = $names();
const picks = computed(() => PressChoices.ofOptions(other.state === "done" ? other.ideas : []));
const isAnswerable = computed(() => isOpen && !!picks.value.length);

const pick = (label: string, from?: Element): void => {
  const one = picks.value.find((idea) => idea.label === label);
  if (one && from) emit("pick", one, from);
};
</script>

<template>
  <ConversationBubbleAfter>
    <ConversationBubble :at="other.at" class="asked" side="mine" tick="read">
      <p class="words">{{ HelperSays.ASK }}</p>
    </ConversationBubble>
    <p v-if="other.state === 'looking'" class="looking" data-slides role="status">
      <HelperFace :size="22" state="working" />
      <span class="line">Looking for what {{ asker }} missed</span>
    </p>
    <ErrorLine v-else-if="other.state === 'failed'" class="failed" data-slides :text="other.line" />
    <ConversationBubble v-else :at="other.cameAt" class="brought" :is-full="isAnswerable">
      <span class="by">
        <HelperFace :size="22" />
        <span>
          <b>{{ HelperSays.NAME }}</b>
          hasn't seen {{ asker }}'s pick
        </span>
      </span>
      <p class="words">{{ names.named(other.line) }}</p>
      <QuestionAnswers
        v-if="isAnswerable"
        class="answers"
        :is-answering="isBusy"
        :options="picks"
        :question="other.line"
        @pick="pick"
      />
    </ConversationBubble>
  </ConversationBubbleAfter>
</template>

<style scoped>
.words {
  @apply m-0;
}

.by + .words {
  @apply mt-1;
}

.asked,
.looking,
.failed,
.brought {
  @apply mt-2.75;
}

.brought {
  --ink-who: initial;
}

.by,
.looking {
  @apply flex items-center gap-2 ink-text-small text-ink-secondary;
}

.by b {
  @apply font-medium text-ink;
}

.looking {
  @apply mb-0 self-start;
}

.line {
  @apply ink-breathe;
}

.words:last-of-type:not(:has(~ .answers)) {
  @apply stamp-room;
}

.answers {
  @apply bubble-answers;
}
</style>
