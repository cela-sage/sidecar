<script lang="ts" setup>
const {
  canOpen = true,
  detail = "",
  hasFace = false,
  title,
} = defineProps<{ canOpen?: boolean; detail?: string; hasFace?: boolean; title: string }>();
const emit = defineEmits<{ open: [] }>();
</script>

<template>
  <ConversationBubble class="bubble">
    <div class="row">
      <span class="mark" :data-face="hasFace"><slot /></span>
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
</style>
