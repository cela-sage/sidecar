<script lang="ts" setup>
import { IconButton, Menu, Tooltip, type MenuEntry } from "@cela/design";

const { isShown, name, text } = defineProps<{ isShown: boolean; name: string; text: string }>();

const emit = defineEmits<{ delete: []; hide: []; show: [] }>();

const MORE: MenuEntry[] = [{ danger: true, id: "delete", label: "Delete" }];

const copy = useCopy();

const act = (id: string): void => {
  if (id === "delete") emit("delete");
};
</script>

<template>
  <!-- The bar keeps its mousedown from the editor, which would otherwise put the caret in the source and show it again. -->
  <div class="bar" contenteditable="false" @mousedown.prevent.stop>
    <span class="name">{{ name }}</span>
    <Tooltip :label="isShown ? 'Hide the source' : 'Show the source'">
      <IconButton
        icon="eye"
        :label="isShown ? 'Hide the source' : 'Show the source'"
        :pressed="isShown"
        size="sm"
        @click="isShown ? emit('hide') : emit('show')"
      />
    </Tooltip>
    <Tooltip label="Copy the source">
      <IconButton icon="copy" label="Copy the source" size="sm" @click="copy(text, 'Copied the source')" />
    </Tooltip>
    <Menu align="end" aria-label="More for this block" :items="MORE" size="sm" variant="ghost" @select="act" />
  </div>
</template>

<style scoped>
.bar {
  @apply flex h-8.5 items-center gap-0.5 border-b border-line pr-1.5 pl-3;
}

.name {
  @apply flex-1 ink-text-meta text-ink-tertiary;
}
</style>
