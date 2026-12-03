<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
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
      <Tooltip :label="step.tip">
        <component
          :is="pressable ? 'button' : 'span'"
          class="step"
          :aria-disabled="pressable ? !!step.isOff : undefined"
          :aria-label="`${step.label}, ${step.says}`"
          :data-live="!!step.isLive"
          :data-pressable="pressable"
          :data-state="step.state"
          :type="pressable ? 'button' : undefined"
          @click="pick(step)"
        >
          <span class="node" aria-hidden="true">
            <Icon v-if="step.state === 'done'" name="check" :size="12" />
            <span v-else-if="step.isLive" class="dot breathe" />
          </span>
          <span v-if="step.state === 'now'">{{ step.label }}</span>
        </component>
      </Tooltip>
    </template>
  </span>
</template>

<style scoped>
.steps {
  @apply inline-flex flex-none items-center gap-1.5;
}

.line {
  @apply h-px w-3 flex-none bg-line-strong;
}

.step {
  @apply inline-flex h-6 flex-none items-center gap-1.5 border-0 bg-transparent p-0 ink-text-caption font-medium whitespace-nowrap text-ink;
}

.step[data-pressable="true"] {
  @apply cursor-pointer;
}

.step[aria-disabled="true"] {
  @apply cursor-default;
}

.node {
  @apply grid size-3.5 flex-none place-items-center rounded-full border border-line-strong text-canvas transition-colors duration-instant ease-out;
}

.step[data-state="done"] .node {
  @apply border-success bg-success;
}

.step[data-state="todo"] .node {
  @apply border-dashed;
}

.step[data-state="now"] .node {
  @apply border-line-strong bg-ink-secondary;
}

.step[data-live="true"] .node {
  @apply border-transparent bg-transparent;
}

.step[data-pressable="true"][aria-disabled="false"][data-state="todo"]:hover .node {
  @apply border-line-strong;
}

.dot {
  @apply size-1.5 rounded-full bg-ink-tertiary;
}
</style>
