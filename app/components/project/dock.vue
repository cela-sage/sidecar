<script lang="ts" setup>
import { AgentAvatar, Composer, Fold, IconButton, Tooltip } from "@cela/design";
import type { ProjectExchange } from "~/stores/project/ask";

const { hasFace = false } = defineProps<{
  /** Chief of Staff waits here until the step has it on stage. */
  hasFace?: boolean;
}>();

const ask = $projectAsk();
const icons = $projectIcon();
const rules = $projectRule();
const state = computed(() => (ask.isBusy ? "working" : "idle"));

// What was said is still there while the prompt folds over it.
const shown = ref<ProjectExchange>();
watch(
  () => ask.exchange,
  (now) => (shown.value = now ?? shown.value),
  { immediate: true },
);
</script>

<template>
  <div class="dock" data-region="onboarding-prompt" :data-over="!!ask.exchange && !!rules.open">
    <Composer
      v-model="ask.text"
      :error="ask.error"
      label="Ask Chief of Staff"
      :placeholder="ask.placeholder"
      send-tip="Ask Chief of Staff"
      :tray-open="!!ask.exchange"
      @send="(said) => ask.send(said.trim())"
    >
      <template #tray>
        <div class="talk" :data-beside="hasFace">
          <div class="words" role="log">
            <p class="told">{{ shown?.told }}</p>
            <Fold :open="!shown?.said"
              ><p class="said breathe">Chief of Staff is {{ icons.isBusy ? "drawing" : "thinking" }}</p></Fold
            >
            <Fold :open="!!shown?.said"
              ><p class="said">{{ shown?.said }}</p></Fold
            >
          </div>
          <Tooltip kbd="esc" label="Close">
            <IconButton icon="x" label="Close what was said" size="sm" @click="ask.hush()" />
          </Tooltip>
        </div>
      </template>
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

/* Over a rule it has an edge of its own, because both are raised. */
.dock[data-over="true"] :deep(.ink-composer) {
  @apply inset-ring inset-ring-line-strong;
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

/* What is said lines up with what is typed under it. */
.talk {
  @apply flex items-start gap-3 pt-2 pb-3 pl-2;
}

.talk[data-beside="true"] {
  @apply pl-10;
}

.words {
  @apply min-w-0 flex-1;
}

.told {
  @apply m-0 line-clamp-2 ink-text-small text-ink-tertiary;
}

.said {
  @apply m-0 pt-1 ink-text-body text-ink;
}

.seat {
  @apply grid h-8 w-0 place-items-center transition-[width] duration-travel ease-in-out motion-reduce:transition-none;
}

.seat[data-taken="true"] {
  @apply w-8;
}
</style>
