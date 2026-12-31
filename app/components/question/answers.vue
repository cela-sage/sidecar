<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import type { PressedAnswer } from "~/utils/question/answer";

const {
  by,
  isAnswering = false,
  size = "lg",
  isMulti = false,
  options,
  question,
  write,
} = defineProps<{
  by?: string;
  isAnswering?: boolean;
  size?: "lg" | "md" | "sm";
  isMulti?: boolean;
  options: PressedAnswer[];
  question: string;
  write?: string;
}>();
const emit = defineEmits<{ pick: [answer: string, from?: Element]; write: [] }>();

const root = useTemplateRef<HTMLElement>("root");
const shown = useStill(
  () => options,
  () => root.value ?? undefined,
);
const isList = computed(() => QuestionAnswer.isList(shown.value, isMulti));
const listed = computed(() => ({
  closed: true as const,
  options: shown.value,
  question,
  ...(isMulti ? { multi: true as const } : {}),
}));

const pick = (label: string, { currentTarget }: MouseEvent): void =>
  emit("pick", label, currentTarget instanceof Element ? currentTarget : undefined);
</script>

<template>
  <div ref="root" class="answers" :data-list="isList" :data-size="size">
    <slot />
    <QuestionOptions
      v-if="isList"
      :by="by"
      :is-answering="isAnswering"
      is-bare
      :question="listed"
      @pick="(answer, from) => emit('pick', answer, from)"
    />
    <div v-if="write || (!isList && shown.length)" :aria-label="question" class="buttons" role="group">
      <template v-if="!isList">
        <Tooltip
          v-for="(one, at) in shown"
          :key="one.label"
          :label="one.reason ?? ''"
          :open="one.reason ? undefined : false"
        >
          <Button
            :disabled="isAnswering"
            :size="size"
            :variant="one.tone ?? (at ? 'secondary' : 'primary')"
            @click="pick(one.label, $event)"
          >
            {{ one.label }}
          </Button>
        </Tooltip>
      </template>
      <slot name="buttons" />
      <Button v-if="write" :size="size" variant="secondary" @click="emit('write')">{{ write }}</Button>
    </div>
  </div>
</template>

<style scoped>
.answers {
  @apply mt-2.5 flex flex-col gap-2;
}

.answers[data-size="sm"] {
  @apply mt-0;
}

.buttons {
  @apply flex flex-wrap gap-1.5;
}

.answers:has(button:enabled:active) :deep([role="group"] button:not(:active)) {
  @apply opacity-50;
}

.buttons :deep(:is(.ink-btn--secondary, .ink-btn--danger):enabled) {
  @apply bg-ink/12 hover:bg-ink/20;
}
</style>
