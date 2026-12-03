<script lang="ts" setup>
import { Check } from "@lucide/vue";
import type { ReviewThread } from "~~/shared/types/artifact";

const { thread } = defineProps<{ thread: ReviewThread }>();
const emit = defineEmits<{ history: [] }>();

const decision = computed(() => thread.ask?.decision);
const byYou = computed(() => decision.value?.who === "YOU");
const recorder = computed(() => decision.value?.recordedBy);
const settledBy = computed(() => {
  if (recorder.value) return `Settled by ${recorder.value}, on your word`;
  return byYou.value ? "Settled by you" : "Settled by the Domain Lead";
});
const isHistoric = computed(() => byYou.value || !!recorder.value);
const at = computed(() =>
  decision.value ? new Date(decision.value.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "",
);
</script>

<template>
  <div v-if="decision" class="row" role="status" data-region="task-settled">
    <UiIcon class="check" :icon="Check" size="xs" />
    <span class="who">{{ settledBy }}</span>
    <span class="when mono-meta">{{ at }}{{ isHistoric ? "" : " · within its reach" }}</span>
    <span class="said">{{ decision.text }}</span>
    <button class="link plain-button focusable" type="button" @click="emit('history')">
      {{ isHistoric ? "See it in the history" : "Read it" }}
    </button>
  </div>
</template>

<style scoped>
.row {
  @apply box-border flex min-h-11 items-center gap-2.5 rounded-xl border border-line-strong bg-surface-raised px-3.5;
}

.check {
  @apply flex-none text-ink;
}

.who {
  @apply flex-none ink-text-body font-medium;
}

.when {
  @apply flex-none text-ink-secondary normal-case;
}

.said {
  @apply min-w-0 flex-1 truncate ink-text-body text-ink-secondary;
}

.link {
  @apply flex-none ink-text-caption font-medium text-ink underline underline-offset-3;
}
</style>
