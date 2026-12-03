<script lang="ts" setup>
import { Button } from "@cela/design";
import type { RuleAddress } from "~~/lib/sidecar/rules";
import type { RuleAnswer } from "~~/shared/types/project-proposal";

const { address, seat } = defineProps<{ address: RuleAddress; seat: string }>();

const question = ref("");
const answer = ref<RuleAnswer>();
const isAsking = ref(false);
const refusal = ref<string>();

const seatChip = computed(() => seat.replace(/^(an?|the) /, ""));

const ask = async (): Promise<void> => {
  if (!question.value.trim() || isAsking.value) return;
  isAsking.value = true;
  refusal.value = undefined;
  const key = encodeURIComponent(address.project);
  const body = {
    question: question.value,
    ...(address.domain ? { domain: address.domain } : {}),
    ...(address.team ? { team: address.team } : {}),
  };
  answer.value = await $fetch<RuleAnswer>(`/api/projects/${key}/ask`, { body, method: "POST" }).catch(
    (error: unknown) => {
      refusal.value = failReason(error) ?? "The seat did not answer.";
      return undefined;
    },
  );
  isAsking.value = false;
};
</script>

<template>
  <div class="ask">
    <div v-if="answer" class="answer">
      <span class="top">
        <span class="chip">{{ seatChip }}</span>
        <span class="question">{{ answer.question }}</span>
      </span>
      <span class="said">{{ answer.answer }}</span>
      <span v-if="answer.from.length" class="from">
        <span class="eye mono-meta">from</span>
        <span v-for="one in answer.from" :key="one.n" class="chip">{{ one.n }} {{ one.name }}</span>
      </span>
    </div>
    <p data-state="error" role="alert" v-if="refusal">{{ refusal }}</p>
    <form class="field" @submit.prevent="ask">
      <input
        v-model="question"
        class="input"
        :aria-label="`Ask ${seatChip}`"
        :class="{ breathe: isAsking }"
        :disabled="isAsking"
        placeholder="Ask this seat, against exactly the layers on screen"
      />
      <Button :disabled="!question.trim() || isAsking" size="sm" type="submit">Ask</Button>
    </form>
  </div>
</template>

<style scoped>
[data-state="message"] {
  @apply m-0 ink-text-body text-ink-secondary;
}

[data-state="message"][data-loading="true"] {
  @apply breathe;
}

[data-state="error"] {
  @apply m-0 ink-text-caption text-danger;
}

.ask {
  @apply flex flex-none flex-col gap-2 border-t border-t-line bg-surface-raised px-3.5 py-3;
}

.answer {
  @apply flex flex-col gap-2;
}

.top {
  @apply flex items-center gap-2;
}

.chip {
  @apply flex-none rounded-sm bg-surface px-1.25 py-px ink-text-meta font-medium tracking-wide text-ink-secondary;
}

.question {
  @apply min-w-0 flex-1 ink-text-body font-medium;
}

.said {
  @apply ink-text-body leading-relaxed text-pretty text-ink;
}

.from {
  @apply flex items-center gap-1.25;
}

.eye {
  @apply tracking-wider text-ink-tertiary;
}

.field {
  @apply flex items-center gap-2;
}

.input {
  @apply h-8 min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 ink-text-caption text-ink outline-none placeholder:text-ink-tertiary;
}
</style>
