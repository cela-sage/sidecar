<script lang="ts" setup>
import { ErrorLine, IconButton, Tooltip } from "@cela/design";
import { compact, uniq } from "es-toolkit";
import type { Decision } from "~~/shared/api/workstream";
import type { AskThread } from "~~/shared/types/workstream/state";

const {
  asker,
  isSending = false,
  judge,
  thread,
} = defineProps<{ asker: string; error?: string; isSending?: boolean; judge: string; thread: AskThread }>();
const emit = defineEmits<{ decide: [answer: Decision] }>();

const names = $names();
const words = ref("");
const question = computed(() => String(thread.body ?? ""));
const pick = computed(() => thread.ask.verdict?.pick);
const picked = computed(() => (pick.value ? thread.ask.options[pick.value - 1] : undefined));
const options = computed(() => uniq(compact([picked.value, ...thread.ask.options])));

const send = (answer: Decision): void => {
  if (!isSending) emit("decide", answer);
};

const choose = (label: string): void => {
  const at = thread.ask.options.findIndex((one) => one.label === label);
  if (at >= 0) send({ option: at + 1 });
};

const sendWords = (): void => {
  const text = words.value.trim();
  if (text) send({ text });
};
</script>

<template>
  <div class="ask">
    <span class="kicker">{{ asker }} asks</span>
    <p class="question">{{ names.named(question) }}</p>
    <QuestionAnswers
      :by="picked ? judge : asker"
      :is-answering="isSending"
      :options="options"
      :question="question"
      size="md"
      @pick="choose"
    />
    <ErrorLine v-if="error" :text="error" />
  </div>
  <div class="own" :data-typing="!!words.trim()">
    <input
      v-model="words"
      class="own-field"
      type="text"
      aria-label="Answer in your own words"
      placeholder="Or answer in your own words…"
      @keydown.enter.prevent="sendWords"
    />
    <Tooltip v-if="words.trim()" label="Send">
      <IconButton icon="arrowUp" label="Send" size="sm" @click="sendWords" />
    </Tooltip>
  </div>
</template>

<style scoped>
.ask {
  @apply flex flex-col ink-text-body;
}

.kicker {
  @apply ink-text-caption text-ink-secondary;
}

.question {
  @apply m-0 ink-text-subheading text-pretty whitespace-pre-line;
}

.own {
  @apply flex items-end gap-2 rounded-xl border border-dashed border-line-strong;
}

.own[data-typing="true"] {
  @apply border-solid border-line-strong bg-surface-raised py-1.5 pr-1.5;
}

.own-field {
  @apply h-9.5 min-w-0 flex-1 border-0 bg-transparent px-3 ink-text-body text-ink outline-none;
}

.own[data-typing="true"] .own-field {
  @apply h-7.5;
}
</style>
