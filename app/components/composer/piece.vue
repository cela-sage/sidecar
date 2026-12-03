<script lang="ts" setup>
import { X } from "@lucide/vue";
import { onClickOutside } from "@vueuse/core";
import type { Component } from "vue";
import type { ElementPick } from "~~/shared/types/pick";

const {
  icon,
  isMono = false,
  label,
  pick,
  preview,
  tip,
} = defineProps<{
  icon: Component;
  isMono?: boolean;
  label: string;
  pick?: ElementPick;
  preview?: string;
  tip?: string;
}>();
const emit = defineEmits<{ remove: [] }>();

const root = useTemplateRef<HTMLElement>("root");
const isOpen = ref(false);

onClickOutside(root, () => {
  isOpen.value = false;
});
</script>

<template>
  <span
    ref="root"
    class="piece"
    :data-image="!!preview"
    :data-open="isOpen"
    :data-tip="preview || pick ? undefined : tip"
    @keydown.esc.stop="isOpen = false"
  >
    <component
      :is="pick ? 'button' : 'span'"
      class="face"
      :aria-expanded="pick ? isOpen : undefined"
      :data-tip="pick && !isOpen ? 'What goes with your message' : undefined"
      :type="pick ? 'button' : undefined"
      @click="pick && (isOpen = !isOpen)"
    >
      <img v-if="preview" alt="" class="thumb" :src="preview" />
      <UiIcon v-else class="piece-icon" :icon="icon" size="xs" />
      <span class="piece-label" :data-mono="isMono">{{ label }}</span>
    </component>
    <button
      class="remove plain-button focusable"
      aria-label="Remove"
      data-tip="Remove"
      type="button"
      @click="emit('remove')"
    >
      <UiIcon :icon="X" size="xs" />
    </button>
    <img v-if="preview && !pick" alt="" class="peek" :src="preview" />
    <ComposerPickCard v-if="pick && isOpen" :pick="pick" />
  </span>
</template>

<style scoped>
.piece {
  @apply relative inline-flex h-7 max-w-full items-center gap-1.75 rounded-md border border-line bg-surface-raised pr-1 pl-2.25;
}

.piece[data-image="true"] {
  @apply pl-1;
}

.piece[data-open="true"] {
  @apply border-ink;
}

.face {
  @apply inline-flex min-w-0 cursor-default items-center gap-1.75 border-0 bg-transparent p-0 text-ink;
}

button.face {
  @apply cursor-pointer;
}

.piece-icon {
  @apply flex-none text-ink-secondary;
}

.thumb {
  @apply size-5 flex-none rounded-xs object-cover;
}

.piece-label {
  @apply min-w-0 truncate ink-text-caption font-medium;
}

.piece-label[data-mono="true"] {
  @apply font-mono;
}

.remove {
  @apply inline-flex size-5 flex-none items-center justify-center rounded-sm border-0 bg-transparent p-0 text-ink-secondary;
}

.peek {
  @apply pointer-events-none absolute bottom-full left-0 z-10 mb-2 max-h-60 max-w-80 rounded-lg border border-line bg-surface opacity-0 shadow-float transition-opacity duration-quick ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .remove:hover {
    @apply bg-surface text-ink;
  }

  .piece:hover .peek {
    @apply opacity-100;
  }
}
</style>
