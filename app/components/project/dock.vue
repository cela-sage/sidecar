<script lang="ts" setup>
import { AgentAvatar, Composer } from "@cela/design";

const { hasFace = false } = defineProps<{
  /** Chief of Staff waits here until the step has it on stage. */
  hasFace?: boolean;
}>();

const ask = $projectAsk();
const state = computed(() => (ask.isBusy ? "working" : "idle"));
</script>

<template>
  <div class="dock" data-region="onboarding-prompt">
    <Composer
      v-model="ask.text"
      :error="ask.error"
      :hint="ask.isBusy ? 'Chief of Staff is on it' : undefined"
      label="Ask Chief of Staff"
      :placeholder="ask.placeholder"
      send-tip="Ask Chief of Staff"
      @send="(said) => ask.send(said.trim())"
    >
      <template #start>
        <span class="seat" :data-taken="hasFace">
          <AgentAvatar
            v-if="hasFace"
            data-film="Chief of Staff"
            data-space="chief"
            data-space-move="carry"
            :size="28"
            v-bind="faceOf({ name: 'Chief of Staff', role: 'EA', state })"
          />
        </span>
      </template>
    </Composer>
  </div>
</template>

<style scoped>
/* A long ask grows up over the stage, which keeps its place. */
.dock {
  @apply relative flex h-16 w-full items-end justify-center px-6 pb-4;
}

.dock :deep(.ink-composer__input) {
  @apply field-sizing-content max-h-34 scrollbar-none;
}

.dock :deep(.ink-composer__start) {
  @apply w-auto;
}

/* The stage above keeps its size, so what did not land is said over the prompt rather than under it. */
.dock :deep(.ink-error-line) {
  @apply absolute bottom-full m-0 mb-2 w-full max-w-(--column-width) px-4;
}

.seat {
  @apply grid h-8 w-0 place-items-center transition-[width] duration-travel ease-in-out motion-reduce:transition-none;
}

.seat[data-taken="true"] {
  @apply w-8;
}
</style>
