<script lang="ts" setup>
import { Button, ErrorLine, Icon, TextField } from "@cela/design";
import type { ComponentPublicInstance } from "vue";
import type { PressLook, PressSend } from "~/composables/press";
import type { PressPick } from "~/utils/press";

const { isBusy, line, picks, risk, said, state, step, title } = defineProps<
  PressLook & {
    by?: string;
    label: string;
    line?: string;
    picks: PressPick[];
    risk?: string;
    step?: string;
    title?: string;
  }
>();
const emit = defineEmits<{ pick: [pick: PressPick] }>();
defineSlots<{
  after?: () => unknown;
  before?: () => unknown;
  buttons?: () => unknown;
  default?: () => unknown;
  foot?: () => unknown;
  other?: (given: { isBusy: boolean; isOpen: boolean; send: PressSend }) => unknown;
}>();

const inChat = !!useAfterBubble();
const names = $names();
const answer = useTemplateRef<ComponentPublicInstance>("answer");
const answers = useTemplateRef<ComponentPublicInstance>("answers");
const asking = ref<PressPick>();
const note = ref("");
const origin = shallowRef<Element>();

const isSettled = useStill(
  () => !!state,
  () => answers.value?.$el,
);
const isOpen = computed(() => !said && !isSettled.value && picks.length > 0);
const isAnswerable = computed(() => isOpen.value && !asking.value);
const isLine = computed(() => !line && !risk && !QuestionAnswer.isList(picks));

const send: PressSend = (pick, from) => {
  origin.value = from;
  emit("pick", pick);
};

const pick = (label: string, from?: Element): void => {
  const one = picks.find((pressed) => pressed.label === label);
  if (one?.asks) asking.value = one;
  else if (one && from) send(one, from);
};

const sendBack = (event: Event): void => {
  const text = note.value.trim();
  const from = event instanceof SubmitEvent && event.submitter;
  if (asking.value && text && from) send({ ...asking.value, text, label: `${asking.value.label}: ${text}` }, from);
};

watch(
  () => said,
  async (now) => {
    const from = origin.value;
    origin.value = undefined;
    if (!now || !from?.isConnected) return;
    const was = Motion.lookOf(from);
    await nextTick();
    if (answer.value) Motion.grow(answer.value.$el, was);
  },
);
</script>

<template>
  <section :aria-label="label" class="card" data-region="press-card" :data-plain="!inChat">
    <slot />
    <div v-if="title || isAnswerable" class="ask" :data-line="isLine">
      <p v-if="title" class="words">{{ names.named(title) }}</p>
      <p v-if="line" class="words">{{ names.named(line) }}</p>
      <p v-if="risk" class="words" data-kind="risk">{{ names.named(risk) }}</p>
      <QuestionAnswers
        v-if="isAnswerable"
        :key="step"
        ref="answers"
        :by="by"
        class="answers"
        :is-answering="isBusy"
        :options="picks"
        :question="title ?? label"
        @pick="pick"
      >
        <slot name="before" />
        <template #buttons><slot name="buttons" /></template>
        <template v-if="$slots.foot" #foot><slot name="foot" /></template>
      </QuestionAnswers>
    </div>
    <slot :is-busy="isBusy" :is-open="isAnswerable" name="other" :send="send" />
    <p v-if="earlier && isOpen" class="state">You answered an earlier one at {{ earlier }}</p>
    <form v-if="isOpen && asking" class="note" @submit.prevent="sendBack">
      <TextField v-model="note" autofocus :label="asking.asks ?? ''" />
      <div class="ends">
        <Button :disabled="isBusy" size="lg" @click="asking = undefined">Cancel</Button>
        <Button :disabled="isBusy || !note.trim()" size="lg" type="submit" variant="primary">{{ asking.label }}</Button>
      </div>
    </form>
    <ConversationBubbleAfter v-if="said && inChat">
      <ConversationBubble ref="answer" :at="at" class="answer" side="mine" :tick="tick">
        <p class="words">{{ names.named(said) }}</p>
      </ConversationBubble>
      <slot name="after" />
      <p v-if="state" class="state told" data-slides>{{ names.named(state) }}</p>
      <ErrorLine v-if="error" class="missed told" data-slides :text="error" />
    </ConversationBubbleAfter>
    <template v-else>
      <p v-if="said" class="state">
        <Icon name="check" :size="14" />
        {{ names.named(said) }}
        <time>{{ When.clock(at) }}</time>
      </p>
      <slot v-if="said" name="after" />
      <p v-if="state" class="state">{{ names.named(state) }}</p>
      <ErrorLine v-if="error" class="missed" :text="error" />
    </template>
  </section>
</template>

<style scoped>
.card {
  @apply bubble-parts w-full;
}

.card[data-plain="true"] {
  @apply gap-1.5 [--ink-beside:0px];
}

.ask {
  @apply flex flex-col;
}

/* A short question and its buttons share a line while both fit on it. */
.ask[data-line="true"] {
  @apply flex-row flex-wrap items-center gap-x-3.5 gap-y-3;
}

.ask[data-line="true"]:has(> .answers) {
  @apply mb-1.5;
}

.card .ask[data-line="true"] > .answers {
  @apply my-0;
}

.words,
.card .ask > .words {
  @apply m-0;
}

.ask > .words:not([data-kind="risk"]) {
  @apply ink-text-body-lg;
}

.card .ask > .words + .words {
  @apply mt-2.5;
}

.card .ask > .words[data-kind="risk"] {
  @apply mt-1 ink-text-small text-ink-secondary;
}

.words:last-of-type:not(:has(~ .answers)) {
  @apply stamp-room;
}

.card[data-plain="false"] .answers {
  @apply bubble-answers;
}

.answer {
  @apply mt-2.75;
}

.note {
  @apply flex w-90 max-w-full flex-col gap-1.5;
}

.note :deep(.ink-field) {
  @apply max-w-none;
}

.ends {
  @apply flex justify-end gap-1.5;
}

.state {
  @apply m-0 flex items-center gap-1.5 self-start pr-(--stamp-width,0px) ink-text-small text-ink-secondary tabular-nums;
}

.missed {
  @apply self-start;
}

.told {
  @apply mt-1.5 self-end;
}
</style>
