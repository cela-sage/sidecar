<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import type { Editor } from "@tiptap/core";
import type { InkName } from "~~/shared/utils/markdown";
import { EditorCommand, EditorMenu, type EditorKind, type EditorRow } from "~/utils/editor";

const { current, editor, kinds } = defineProps<{
  current?: EditorKind;
  editor: Editor;
  kinds: readonly EditorKind[];
}>();

// Code within a line stands in the same bar, so a block of it needs a look and a name of its own.
const LOOKS: Partial<Record<InkName, Pick<EditorRow, "icon" | "label">>> = {
  code: { icon: "squareTerminal", label: "Block of code" },
};

const rows = computed(() =>
  EditorMenu.turns()
    .filter((row) => kinds.some((kind) => EditorMenu.isKind(row, kind)))
    .map((row) => ({ ...row, ...LOOKS[row.kind.name] })),
);

const isPressed = (row: EditorRow): boolean => EditorMenu.isKind(row, current);

const press = (row: EditorRow): void => {
  EditorCommand.turn(editor, isPressed(row) ? { name: "paragraph" } : row.kind);
};
</script>

<template>
  <Tooltip v-for="row in rows" :key="row.id" :label="row.label">
    <IconButton
      :icon="NameIcon.isIcon(row.icon) ? row.icon : undefined"
      :label="row.label"
      :pressed="isPressed(row)"
      size="sm"
      @click="press(row)"
      @mousedown.prevent
    />
  </Tooltip>
</template>
