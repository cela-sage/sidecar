<script lang="ts" setup>
import { Attachment, type AttachmentTone, Tooltip } from "@cela/design";

const {
  canOpen = true,
  detail = "",
  hasFace = false,
  isSmall = false,
  tip = "",
  title,
  tone,
} = defineProps<{
  canOpen?: boolean;
  detail?: string;
  hasFace?: boolean;
  isSmall?: boolean;
  tip?: string;
  title: string;
  tone?: AttachmentTone;
}>();
const emit = defineEmits<{ open: [] }>();
</script>

<template>
  <Tooltip v-if="isSmall" :label="tip" :open="tip ? undefined : false">
    <Attachment :disabled="!canOpen" :label="title" :tone="tone" @click="emit('open')">
      <template #lead><slot /></template>
      <template v-if="detail || $slots.detail" #default>
        <slot name="detail">{{ detail }}</slot>
      </template>
    </Attachment>
  </Tooltip>
  <ConversationBubble v-else class="bubble">
    <div class="row">
      <span class="mark" :data-face="hasFace" :data-tone="tone"><slot /></span>
      <div class="words">
        <button class="open plain-button" :disabled="!canOpen" type="button" @click="emit('open')">{{ title }}</button>
        <div v-if="detail || $slots.detail" class="detail">
          <slot name="detail">{{ detail }}</slot>
        </div>
      </div>
      <div v-if="$slots.act" class="act"><slot name="act" /></div>
    </div>
    <slot name="under" />
  </ConversationBubble>
</template>

<style scoped>
.bubble[data-inside="true"] {
  @apply -mx-2 max-w-none rounded-lg px-2 py-1;
}

.bubble:has(.open:enabled:hover) {
  background-image: linear-gradient(color-mix(in srgb, var(--ink) 5%, transparent) 0 0);
}

.row {
  @apply flex min-w-0 items-center gap-3;
}

.row:has(.act) {
  @apply min-h-10.5;
}

.mark {
  @apply grid size-7 flex-none place-items-center rounded-md bg-ink/9 text-ink;
}

.mark[data-face="true"] {
  @apply bg-transparent;
}

.mark[data-tone="success"] {
  @apply text-success;
}

.mark[data-tone="danger"] {
  @apply text-danger;
}

.mark[data-tone="pending"] {
  @apply text-pending;
}

.mark[data-tone="merged"] {
  @apply text-merged;
}

.mark[data-tone="quiet"] {
  @apply text-ink-secondary;
}

.words {
  @apply flex min-w-0 flex-1 flex-col;
}

.open {
  @apply max-w-full truncate border-0 bg-transparent p-0 text-left ink-text-body-strong text-ink outline-none;
}

.open::after {
  @apply absolute inset-0 rounded-[inherit] content-[""];
}

.open:focus-visible::after {
  @apply outline-2 outline-offset-2 outline-focus-ring;
}

.open:disabled {
  @apply cursor-default;
}

.open:disabled::after {
  @apply hidden;
}

.detail {
  @apply truncate pr-(--stamp-width,0px) ink-text-small text-ink-secondary;
}

.act {
  @apply relative z-1 -mt-0.5 flex flex-none items-center gap-1.5 self-start;
}

.bubble[data-inside="true"] .act {
  @apply mt-0 self-center;
}
</style>
