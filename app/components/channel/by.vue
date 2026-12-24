<script lang="ts" setup>
import type { Speaker } from "~/utils/channel/cast";

const { at, speaker } = defineProps<{ at: string; speaker: Speaker }>();
</script>

<template>
  <header class="by">
    <b class="name">{{ speaker.name }}</b>
    <OrgAgentRoleTag v-if="speaker.kind === 'agent'" :role="speaker.role" />
    <time class="at" :datetime="at">{{ When.clock(at) }}</time>
  </header>
</template>

<style scoped>
.by {
  @apply mb-0.5 flex min-w-0 items-baseline gap-2;
}

.name {
  @apply truncate ink-text-body-lg font-medium;
}

.at {
  @apply flex-none ink-text-small text-ink-tertiary tabular-nums;
}
</style>
