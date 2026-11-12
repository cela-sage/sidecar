<script lang="ts" setup>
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
    <UiFieldMessage v-if="refusal">{{ refusal }}</UiFieldMessage>
    <form class="field" @submit.prevent="ask">
      <input
        v-model="question"
        class="input"
        :aria-label="`Ask ${seatChip}`"
        :class="{ shimmer: isAsking }"
        :disabled="isAsking"
        placeholder="Ask this seat, against exactly the layers on screen"
      />
      <UiButton :disabled="!question.trim() || isAsking" size="xs" type="submit" variant="outline">Ask</UiButton>
    </form>
  </div>
</template>

<style scoped>
.ask {
  @apply flex flex-none flex-col gap-2 border-t border-t-border bg-sunken px-3.5 py-3;
}

.answer {
  @apply flex flex-col gap-2;
}

.top {
  @apply flex items-center gap-2;
}

.chip {
  @apply flex-none rounded-sm bg-raised px-1.25 py-px typo-mono-nano font-semibold tracking-wide text-muted;
}

.question {
  @apply min-w-0 flex-1 typo-body font-semibold;
}

.said {
  @apply typo-body leading-relaxed text-pretty text-fg;
}

.from {
  @apply flex items-center gap-1.25;
}

.eye {
  @apply tracking-wider text-subtle;
}

.field {
  @apply flex items-center gap-2;
}

.input {
  @apply h-8 min-w-0 flex-1 rounded-lg border border-border bg-raised px-2.5 typo-caption text-fg outline-none placeholder:text-subtle;
}
</style>
