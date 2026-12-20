<script lang="ts" setup>
import { AgentAvatar, Composer } from "@cela/design";

const { hint, placeholder } = defineProps<{ hint: string; placeholder: string }>();

const np = $newProject();
const text = ref("");

const isWorking = computed(() => np.phase === "reading" || np.phase === "proposing");
const state = computed(() => (isWorking.value ? "working" : "idle"));
</script>

<template>
  <div class="dock">
    <AgentAvatar :size="32" v-bind="faceOf({ name: 'Chief of Staff', role: 'EA', state })" />
    <Composer
      v-model="text"
      class="field"
      :error="np.askFailure"
      :hint="isWorking ? 'Chief of Staff is on it' : hint"
      label="Ask Chief of Staff"
      :placeholder="placeholder"
      send-tip="Ask Chief of Staff · ↵"
      @send="(said) => np.askChief(said.trim())"
    />
  </div>
</template>

<style scoped>
.dock {
  @apply flex w-180 max-w-full items-end gap-3;
}

.field {
  @apply min-w-0 flex-1;
}
</style>
