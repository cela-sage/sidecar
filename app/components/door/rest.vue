<script lang="ts" setup>
import type { MascotState } from "~/components/claude/mascot.vue";

defineProps<{ count: number; mascot: MascotState; step?: string }>();
defineEmits<{ open: [] }>();
</script>

<template>
  <button
    class="rest plain-button focusable"
    data-tip="Ask the assistant · {alt enter}"
    type="button"
    @click="$emit('open')"
  >
    <span class="perch"><ClaudeMascot :size="30" :state="mascot" /></span>
    <span class="who">
      <span class="who-name">Assistant</span>
      <span v-if="step" class="who-line shimmer">{{ step }}</span>
      <span v-else class="who-line" data-quiet="true">acts for you</span>
    </span>
    <span v-if="count" class="count" data-tip="In the backlog, waiting to be routed"
      ><OrgMark mark="queued" />{{ count }}</span
    >
    <span class="ask">Ask</span>
  </button>
</template>

<style scoped>
.rest {
  @apply flex h-12 items-center gap-2 rounded-full border-0 bg-transparent py-0 pr-1.5 pl-1 text-left text-fg;
}

.perch {
  @apply flex h-9 w-9.5 flex-none items-center justify-center;
}

.who {
  @apply flex max-w-55 min-w-0 flex-col gap-px;
}

.who-name {
  @apply typo-body leading-tight font-extrabold;
}

.who-line {
  @apply truncate typo-caption leading-tight font-medium;
}

.who-line[data-quiet="true"] {
  @apply font-normal text-muted;
}

.count {
  @apply inline-flex h-5.5 flex-none items-center gap-1.25 rounded-full bg-sunken px-2 typo-mono-micro font-semibold text-fg;
}

.ask {
  @apply ml-1 inline-flex h-8.5 flex-none items-center rounded-full bg-fg px-3.5 typo-caption font-semibold text-canvas;
}
</style>
