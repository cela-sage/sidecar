<script lang="ts" setup>
import { IconButton, MenuItem, MenuList, Tooltip } from "@cela/design";
import { EditorContent } from "@tiptap/vue-3";
import { useEditorFile } from "~/composables/editor/file";
import { BlockTone, EditorCommand } from "~/utils/editor";

const { slug } = defineProps<{ slug: string }>();

const emit = defineEmits<{ unmapped: [] }>();

const picker = useTemplateRef<HTMLInputElement>("picker");

const { editor, save, take, unread } = useEditorFile({
  isFocused: true,
  slug: () => slug,
  unmapped: () => emit("unmapped"),
  unreadable: "The description could not be read.",
});

const tone = (picked: BlockTone | undefined, close: () => void): void => {
  const chain = editor.value?.chain().focus();
  if (picked) chain?.setMark("tone", { tone: picked }).run();
  else chain?.unsetMark("tone").run();
  close();
};

const pick = (event: Event): void => {
  if (!(event.target instanceof HTMLInputElement)) return;
  take(event.target.files ?? undefined);
  event.target.value = "";
};

defineExpose({ finish: save });
</script>

<template>
  <div class="blocks" data-region="ticket-blocks">
    <div class="tools">
      <Tooltip label="Add an image">
        <IconButton icon="imagePlus" label="Add an image" size="sm" @click="picker?.click()" />
      </Tooltip>
      <Tooltip label="Add two columns">
        <IconButton
          icon="columns"
          label="Add two columns"
          size="sm"
          @click="editor && EditorCommand.insert(editor, { kind: { name: 'columns' } })"
        />
      </Tooltip>
      <Popover placement="bottom" width="w-40">
        <template #trigger>
          <Tooltip label="Colour the selection">
            <IconButton icon="palette" label="Colour the selection" size="sm" />
          </Tooltip>
        </template>
        <template #default="{ close }">
          <MenuList label="Colour the selection">
            <MenuItem v-for="one in BlockTone" :key="one" @click="tone(one, close)">
              <i class="swatch" :data-tone="one" />{{ one }}
            </MenuItem>
            <MenuItem @click="tone(undefined, close)">none</MenuItem>
          </MenuList>
        </template>
      </Popover>
      <span class="grow" />
      <slot />
      <input ref="picker" accept="image/*" class="picker" multiple type="file" @change="pick" />
    </div>
    <p v-if="unread" class="state error">{{ unread }}</p>
    <EditorContent v-else class="page scrollbar-none" :editor="editor" />
    <EditorMenuSlash v-if="editor && !unread" :editor="editor" />
    <EditorMenuToolbar v-if="editor && !unread" :editor="editor" />
  </div>
</template>

<style scoped>
.blocks {
  @apply flex min-h-0 flex-1 flex-col;
}

.tools {
  @apply flex h-10 flex-none items-center gap-1 border-b border-b-line px-3;
}

.grow {
  @apply flex-1;
}

.picker {
  @apply hidden;
}

.state {
  @apply state-line text-center;
}

.state.error {
  @apply text-danger;
}

.swatch {
  @apply size-3 flex-none rounded-full bg-current;
}

.page {
  @apply min-h-0 flex-1 overflow-y-auto pb-(--float-clear);
}

.page :deep(.tiptap) {
  @apply mx-auto flex min-h-full w-full max-w-190 flex-col gap-3 px-6 py-6 ink-text-body leading-relaxed outline-none;
}

/* The page's type stops at a block's own drawing, such as a card, which draws the way the chat draws it. */
.page :deep(.tiptap h1:not([data-drawing] *)) {
  @apply m-0 ink-text-title font-medium;
}

.page :deep(.tiptap h2:not([data-drawing] *)) {
  @apply m-0 mt-3 ink-text-subheading;
}

.page :deep(.tiptap h3:not([data-drawing] *)) {
  @apply m-0 mt-2 ink-text-body-strong;
}

.page :deep(.tiptap p:not([data-drawing] *)) {
  @apply m-0;
}

.page :deep(.tiptap ul:not([data-drawing] *)),
.page :deep(.tiptap ol:not([data-drawing] *)) {
  @apply m-0 flex flex-col gap-1 pl-5;
}

.page :deep(.tiptap blockquote:not([data-drawing] *)) {
  @apply m-0 border-l-2 border-l-line-strong pl-3.5 text-ink-secondary;
}

.page :deep(.tiptap pre:not([data-drawing] *)) {
  @apply m-0 overflow-x-auto rounded-xl bg-surface-raised p-3 ink-text-meta font-mono;
}

.page :deep(.tiptap :not(pre) > code:not([data-drawing] *)) {
  @apply rounded-sm bg-surface-raised px-1 font-mono;
}

.page :deep(.tiptap img:not([data-drawing] *)) {
  @apply max-w-full rounded-xl;
}

.page :deep(.tiptap a:not([data-drawing] *)) {
  @apply text-ink-secondary underline;
}

.page :deep(.tiptap [data-ink="command"]) {
  @apply rounded-sm bg-surface-raised px-1.5 py-0.5 ink-text-caption font-mono text-ink;
}

.page :deep(.tiptap .ProseMirror-selectednode) {
  @apply outline-2 outline-offset-2 outline-focus-ring;
}

.page :deep(.tiptap [data-columns]) {
  @apply grid auto-cols-fr grid-flow-col gap-5;
}

.page :deep(.tiptap [data-column]) {
  @apply flex min-w-0 flex-col gap-3 rounded-lg outline-1 outline-line outline-dashed;
}

.page :deep([data-tone="error"]),
.swatch[data-tone="error"] {
  @apply text-danger;
}

.page :deep([data-tone="warning"]),
.swatch[data-tone="warning"] {
  @apply text-ink;
}

.page :deep([data-tone="success"]),
.swatch[data-tone="success"] {
  @apply text-success;
}

.page :deep([data-tone="info"]),
.swatch[data-tone="info"] {
  @apply text-ink-secondary;
}

.page :deep([data-tone="accent"]),
.swatch[data-tone="accent"] {
  @apply text-ink-secondary;
}
</style>
