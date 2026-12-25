<script lang="ts" setup>
import { Button, Icon } from "@cela/design";
import type { ReviewThread } from "~~/shared/types/artifact";

const { thread } = defineProps<{ thread: ReviewThread }>();
const emit = defineEmits<{ history: [] }>();

const decision = computed(() => thread.ask?.decision);
const isHistoric = computed(() => decision.value?.who === "YOU" || !!decision.value?.recordedBy);
const at = computed(() => When.clock(decision.value?.at));
</script>

<template>
  <div v-if="decision" class="row" role="status" data-region="task-settled">
    <Icon class="check" name="check" :size="12" />
    <span class="who">{{ Tasks.settledBy(decision) }}</span>
    <span class="when mono-meta">{{ at }}{{ isHistoric ? "" : " · within its reach" }}</span>
    <span class="said">{{ decision.text }}</span>
    <Button size="sm" variant="ghost" @click="emit('history')">
      {{ isHistoric ? "See it in the history" : "Read it" }}
    </Button>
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
</style>
