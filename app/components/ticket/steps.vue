<script lang="ts" setup>
import { Check } from "@lucide/vue";
import type { TicketStep } from "~/utils/ticket/board";

const { steps, pressable = false } = defineProps<{ steps: TicketStep[]; pressable?: boolean }>();
const emit = defineEmits<{ pick: [key: string] }>();

const pick = (step: TicketStep): void => {
  if (pressable && !step.isOff) emit("pick", step.key);
};
</script>

<template>
  <span class="steps" role="group">
    <template v-for="(step, at) in steps" :key="step.key">
      <i v-if="at" class="line" aria-hidden="true" />
      <component
        :is="pressable ? 'button' : 'span'"
        class="step"
        :aria-disabled="pressable ? !!step.isOff : undefined"
        :aria-label="`${step.label}, ${step.says}`"
        :data-live="!!step.isLive"
        :data-pressable="pressable"
        :data-state="step.state"
        :data-tip="step.tip"
        :type="pressable ? 'button' : undefined"
        @click="pick(step)"
      >
        <span class="node" aria-hidden="true">
          <UiIcon v-if="step.state === 'done'" :icon="Check" size="xs" />
          <span v-else-if="step.isLive" class="spinner" />
        </span>
        <span v-if="step.state === 'now'">{{ step.label }}</span>
      </component>
    </template>
  </span>
</template>

<style scoped>
.steps {
  @apply inline-flex flex-none items-center gap-1.5;
}

.line {
  @apply h-px w-3 flex-none bg-border-strong;
}

.step {
  @apply inline-flex h-6 flex-none items-center gap-1.5 border-0 bg-transparent p-0 typo-caption font-medium whitespace-nowrap text-fg;
}

.step[data-pressable="true"] {
  @apply cursor-pointer;
}

.step[aria-disabled="true"] {
  @apply cursor-default;
}

.node {
  @apply grid size-3.5 flex-none place-items-center rounded-full border border-border-strong text-success-content transition-colors duration-(--duration-press) ease-out;
}

.step[data-state="done"] .node {
  @apply border-success bg-success;
}

.step[data-state="todo"] .node {
  @apply border-dashed;
}

.step[data-state="now"] .node {
  @apply border-secondary bg-secondary;
}

.step[data-live="true"] .node {
  @apply border-transparent bg-transparent;
}

.step[data-pressable="true"][aria-disabled="false"][data-state="todo"]:hover .node {
  @apply border-secondary;
}
</style>
