<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import type { QuestionOption } from "~~/shared/types/question";

const {
  isAnswering = false,
  isInline = false,
  isMulti = false,
  options,
  question,
  write,
} = defineProps<{
  isAnswering?: boolean;
  /** They stand beside the question, where there is room for small buttons. */
  isInline?: boolean;
  isMulti?: boolean;
  options: QuestionOption[];
  question: string;
  /** The button that starts an answer in words of your own. */
  write?: string;
}>();
const emit = defineEmits<{ pick: [answer: string]; write: [] }>();

const isLettered = computed(() => QuestionAnswer.isLettered(options, isMulti));
const size = computed(() => (isInline ? "sm" : "md"));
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
  <div v-if="(!isLettered && options.length) || write" class="answers" :data-inline="isInline">
    <template v-if="!isLettered">
      <Tooltip
        v-for="(one, at) in options"
        :key="one.label"
        :label="one.reason ?? ''"
        :open="one.reason ? undefined : false"
      >
        <Button
          :disabled="isAnswering"
          :size="size"
          :variant="at ? 'secondary' : 'primary'"
          @click="emit('pick', one.label)"
        >
          {{ one.label }}
        </Button>
      </Tooltip>
    </template>
    <Button v-if="write" :size="size" variant="secondary" @click="emit('write')">{{ write }}</Button>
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

.answers[data-inline="true"] {
  @apply mt-0 gap-1.5;
}
</style>
