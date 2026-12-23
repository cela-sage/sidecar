<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";

const { at, isStrip } = defineProps<{
  /** When the name comes in, in seconds from the step's start. */
  at: number;
  isStrip: boolean;
}>();

const np = $newProject();
const rules = $projectRule();
const state = computed(() => (np.draft.isAwaiting || rules.isWriting ? "working" : "idle"));
</script>

<template>
  <div class="chief" :data-strip="isStrip">
    <AgentAvatar
      :data-film="'Chief of Staff'"
      :size="40"
      v-bind="faceOf({ name: 'Chief of Staff', role: 'EA', state })"
    />
    <span class="name ink-cue ink-in" :style="{ '--at': at }">Chief of Staff</span>
  </div>
</template>

<style scoped>
.chief {
  @apply absolute top-0 left-0 h-(--h) w-(--w) origin-top-left translate-x-(--x) translate-y-(--y) transition-[translate,scale] duration-travel ease-in-out motion-reduce:transition-none;
}

.chief[data-strip="true"] {
  @apply scale-80;
}

.name {
  @apply absolute top-12 left-1/2 w-24 -translate-x-1/2 text-center ink-text-body-strong whitespace-nowrap transition-[translate,left,top] duration-travel ease-in-out motion-reduce:transition-none;
}

.chief[data-strip="true"] .name {
  @apply top-2.5 left-14 translate-x-0 text-left;
}
</style>
