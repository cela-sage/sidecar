<script lang="ts" setup>
import { AgentAvatar, type Agent } from "@cela/design";

const { face, isAsleep, name, seat } = defineProps<{
  name: string;
  face?: Agent;
  isAsleep?: boolean;
  /** What they are here for, under their name. */
  seat?: string;
}>();
</script>

<template>
  <span class="who">
    <AgentAvatar v-if="face" :asleep="isAsleep" class="face" :size="36" v-bind="face" />
    <span class="words">
      <span class="subject">{{ name }}</span>
      <span v-if="seat" class="seat">{{ seat }}</span>
    </span>
  </span>
</template>

<style scoped>
.who {
  @apply flex min-w-0 items-center gap-3;
}

.face {
  @apply flex-none;
}

.words {
  @apply flex min-w-0 flex-col;
}

.subject {
  @apply min-w-0 truncate ink-text-subheading font-medium;
}

.seat {
  @apply min-w-0 truncate ink-text-small text-ink-tertiary;
}
</style>
