<script lang="ts" setup>
import { AgentAvatar, Tooltip } from "@cela/design";

const { chat } = $code();
const talker = useTalker(() => chat.talker);
const label = computed(() => `Chat with ${talker.value.name}`);
</script>

<template>
  <Tooltip :label="label">
    <button class="open plain-button focusable" :aria-label="label" type="button" @click="chat.open()">
      <AgentAvatar v-if="talker.face" :asleep="talker.isAsleep" :size="24" v-bind="talker.face" />
    </button>
  </Tooltip>
</template>

<style scoped>
.open {
  @apply grid size-8 flex-none place-items-center rounded-full;
}

.open:hover {
  @apply bg-surface-raised;
}
</style>
