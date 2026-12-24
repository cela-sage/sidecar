<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import type { QuestionOption } from "~~/shared/types/question";

const LETTERED_PAST = { label: 32, options: 3 };

const {
  isAnswering = false,
  isMulti = false,
  options,
  question,
  write,
} = defineProps<{
  isAnswering?: boolean;
  isMulti?: boolean;
  options: QuestionOption[];
  question: string;
  /** The button that starts an answer in words of your own. */
  write?: string;
}>();
const emit = defineEmits<{ pick: [answer: string]; write: [] }>();

// Answers that say more than a button holds stand under one another, each with its letter.
const isLettered = computed(
  () =>
    isMulti ||
    options.length > LETTERED_PAST.options ||
    options.some(({ description, label }) => !!description || label.length > LETTERED_PAST.label),
);
const lettered = computed(() => ({
  closed: true as const,
  options,
  question,
  ...(isMulti ? { multi: true as const } : {}),
}));
</script>

<template>
  <QuestionOptions
    v-if="isLettered"
    class="lettered"
    :is-answering="isAnswering"
    is-bare
    :question="lettered"
    @pick="emit('pick', $event)"
  />
  <div v-if="(!isLettered && options.length) || write" class="answers">
    <template v-if="!isLettered">
      <Tooltip
        v-for="(one, at) in options"
        :key="one.label"
        :label="one.reason ?? ''"
        :open="one.reason ? undefined : false"
      >
        <Button :disabled="isAnswering" :variant="at ? 'secondary' : 'primary'" @click="emit('pick', one.label)">{{
          one.label
        }}</Button>
      </Tooltip>
    </template>
    <Button v-if="write" variant="secondary" @click="emit('write')">{{ write }}</Button>
  </div>
</template>

<style scoped>
/* An option's letter stands under the first letter of the question. */
.lettered {
  @apply mt-1.5 -ml-2;
}

.answers {
  @apply mt-3 flex flex-wrap gap-2;
}
</style>
