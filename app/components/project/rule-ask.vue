<script lang="ts" setup>
import { Icon } from "@cela/design";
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
    <p v-if="refusal" class="field-error" role="alert">{{ refusal }}</p>
    <div class="ink-composer compose" :class="{ breathe: isAsking }">
      <ComposerInput
        v-model="question"
        class="entry"
        :label="`Ask ${seatChip}`"
        placeholder="Ask this seat, against exactly the layers on screen"
        @send="ask"
      />
      <button
        class="ink-composer__send"
        :aria-label="`Ask ${seatChip}`"
        type="button"
        :disabled="!question.trim() || isAsking"
        @click="ask"
      >
        <Icon name="arrowUp" />
      </button>
    </div>
  </div>
</template>

<style scoped>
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

/* The strip is the editor's foot, so the composer spans it rather than a column's width. */
.compose {
  @apply min-h-12 max-w-none items-center;
}

.entry {
  @apply min-w-0 flex-1;
}
</style>
