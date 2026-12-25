<script lang="ts" setup>
import { QuestionOption } from "@cela/design";

const { options, picked } = defineProps<{ options: string[]; picked?: string }>();
const emit = defineEmits<{ pick: [option: string] }>();

const LETTERS = "ABCDEFGHIJ";

const pick = (option: string): void => {
  if (!picked) emit("pick", option);
};
</script>

<template>
  <div class="options">
    <QuestionOption
      v-for="(option, at) in options"
      :key="option"
      :aria-busy="picked === option"
      :aria-disabled="picked === option"
      :disabled="!!picked && picked !== option"
      :label="option"
      :letter="LETTERS.charAt(at)"
      :pressed="picked === option"
      @click="pick(option)"
    />
  </div>
</template>

<style scoped>
.options {
  @apply -mx-2 -my-1 flex flex-col;
}

.options :deep(.ink-question__letter) {
  @apply bg-surface-raised;
}
</style>
