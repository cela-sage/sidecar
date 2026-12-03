<script lang="ts" setup>
import { Icon, IconButton, Tooltip, type IconName } from "@cela/design";
import { onClickOutside } from "@vueuse/core";
import type { ElementPick } from "~~/shared/types/pick";

const {
  icon,
  isMono = false,
  label,
  pick,
  preview,
  tip,
} = defineProps<{
  icon: IconName;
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
  <span ref="root" class="piece" :data-image="!!preview" :data-open="isOpen" @keydown.esc.stop="isOpen = false">
    <Tooltip
      :label="pick ? 'What goes with your message' : (tip ?? '')"
      :open="(pick && !isOpen) || (!pick && !preview && tip) ? undefined : false"
    >
      <component
        :is="pick ? 'button' : 'span'"
        class="face"
        :aria-expanded="pick ? isOpen : undefined"
        :type="pick ? 'button' : undefined"
        @click="pick && (isOpen = !isOpen)"
      >
        <img v-if="preview" alt="" class="thumb" :src="preview" />
        <Icon v-else class="piece-icon" :name="icon" :size="12" />
        <span class="piece-label" :data-mono="isMono">{{ label }}</span>
      </component>
    </Tooltip>
    <Tooltip label="Remove">
      <IconButton class="remove" icon="x" label="Remove" size="sm" @click="emit('remove')" />
    </Tooltip>
    <img v-if="preview && !pick" alt="" class="peek" :src="preview" />
    <ComposerPickCard v-if="pick && isOpen" :pick="pick" />
  </span>
</template>

<style scoped>
.piece {
  @apply relative inline-flex h-7 max-w-full items-center gap-1.75 rounded-md bg-[var(--ink-fill,var(--surface-raised))] pr-0.5 pl-2.25;
}

.piece[data-image="true"] {
  @apply pl-1;
}

.piece[data-open="true"] {
  @apply ring-1 ring-line-strong;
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
  @apply size-6;
}

.peek {
  @apply pointer-events-none absolute bottom-full left-0 z-10 mb-2 max-h-60 max-w-80 rounded-md border border-line bg-surface-raised opacity-0 shadow-float transition-opacity duration-quick ease-out;
}

@media (hover: hover) and (pointer: fine) {
  .piece:hover .peek {
    @apply opacity-100;
  }
}
</style>
