<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import type { CanvasNote } from "~~/shared/types/canvas";

const { isEditing, note } = defineProps<{ isEditing: boolean; note: CanvasNote }>();

const emit = defineEmits<{
  drop: [];
  edit: [];
  grab: [event: PointerEvent];
  write: [text: string];
}>();

const field = useTemplateRef<HTMLTextAreaElement>("field");
const text = ref(note.text);

const box = computed(() => ({ left: `${note.x}px`, top: `${note.y}px`, width: `${note.w ?? 240}px` }));

watch(
  () => note.text,
  (next) => {
    if (!isEditing) text.value = next;
  },
);

watch(
  () => isEditing,
  async (on) => {
    if (!on) return;
    text.value = note.text;
    await nextTick();
    field.value?.focus();
  },
  { immediate: true },
);
</script>

<template>
  <div class="note group" :data-kind="note.kind ?? 'sticky'" :style="box">
    <textarea
      v-if="isEditing"
      ref="field"
      v-model="text"
      aria-label="Note"
      class="text"
      rows="4"
      @blur="emit('write', text)"
      @keydown.escape.stop="emit('write', text)"
    />
    <p v-else class="text" @dblclick="emit('edit')" @pointerdown.stop="emit('grab', $event)">
      {{ note.text || "Empty note" }}
    </p>
    <Tooltip label="Delete note">
      <IconButton class="drop" icon="x" label="Delete note" size="sm" @click="emit('drop')" />
    </Tooltip>
  </div>
</template>

<style scoped>
.note {
  @apply absolute rounded-md bg-surface-raised p-3 [--ink-fill:var(--surface)];
}

.note[data-kind="title1"] {
  @apply bg-transparent p-0;
}

.text {
  @apply m-0 block w-full cursor-grab resize-none border-0 bg-transparent p-0 ink-text-body whitespace-pre-wrap text-ink outline-none;
}

textarea.text {
  @apply cursor-text;
}

.note[data-kind="title1"] .text {
  @apply ink-text-title;
}

.drop {
  @apply absolute -top-3 -right-3 opacity-0 transition-opacity duration-quick ease-out group-hover:opacity-100 focus-visible:opacity-100;
}
</style>
