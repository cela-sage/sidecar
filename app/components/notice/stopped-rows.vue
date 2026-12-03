<script lang="ts" setup>
import { Check, LoaderCircle } from "@lucide/vue";
import type { StoppedLine } from "~/utils/notice-cards";

const SHOWN = 4;

const { isOpen, lines, isMixed } = defineProps<{ isMixed: boolean; isOpen: boolean; lines: StoppedLine[] }>();
const emit = defineEmits<{ more: []; open: [key: string] }>();

const shown = computed(() => (isOpen ? lines : lines.slice(0, SHOWN)));
const left = computed(() => lines.length - SHOWN);
</script>

<template>
  <ul class="rows" aria-label="Stopped conversations">
    <li v-for="line in shown" :key="line.key" class="row" :data-state="line.state">
      <button
        class="open plain-button focusable"
        :data-tip="`Opens ${line.name}'s conversation`"
        type="button"
        @click="emit('open', line.key)"
      >
        <ChannelFace :size="20" :speaker="line.speaker" />
        <span class="name">{{ line.name }}</span>
        <span class="where">{{ line.where }}</span>
      </button>
      <span v-if="line.state === 'sending'" class="end" aria-label="Sending"
        ><UiIcon class="spin" :icon="LoaderCircle" size="sm"
      /></span>
      <span v-else-if="line.state === 'sent'" class="end" aria-label="Sent"><UiIcon :icon="Check" size="sm" /></span>
      <span v-else-if="line.note" class="end note" :data-tip="line.note">{{ line.note }}</span>
      <span v-else-if="isMixed" class="end cause" :data-tip="line.cause">{{ line.cause }}</span>
    </li>
    <li v-if="left > 0" class="row">
      <button class="more plain-button focusable" type="button" @click="emit('more')">
        {{ isOpen ? "Fewer" : `${left} more` }}
      </button>
    </li>
  </ul>
</template>

<style scoped>
.rows {
  @apply m-0 flex min-h-0 flex-none list-none flex-col p-0;
}

.row {
  @apply flex h-6.5 items-center gap-2;
}

.open {
  @apply flex min-w-0 flex-1 items-center gap-2 border-0 bg-transparent p-0 text-left;
}

.name {
  @apply flex-none ink-text-caption font-medium;
}

.where {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}

.end {
  @apply flex max-w-40 flex-none items-center justify-end truncate ink-text-caption text-ink-secondary;
}

.cause {
  mask-image: linear-gradient(to right, transparent, black 12px);
}

.row[data-state="sent"] .end {
  @apply text-success;
}

.more {
  @apply border-0 bg-transparent p-0 ink-text-caption font-medium text-ink hover:text-ink;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .spin {
    animation: none;
  }
}
</style>
