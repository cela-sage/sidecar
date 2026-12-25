<script lang="ts" setup>
import type { Editor } from "@tiptap/core";
import { EditorCommand, EditorMenu, type EditorKind, type EditorRow, type EditorRowSpot } from "~/utils/editor";

const { current, editor } = defineProps<{ current?: EditorKind; editor: Editor }>();

const emit = defineEmits<{ turned: [] }>();

const rows = EditorMenu.turns().filter((row) => !EditorMenu.isKind(row, current));

const raised = ref<string>();
const spot = ref<EditorRowSpot>({ height: 0 });

const hovered = computed(() => rows.find((row) => row.id === raised.value));
const turned = computed(() => (hovered.value ? EditorCommand.turnedOf(editor, hovered.value.kind) : undefined));

const turn = (row: EditorRow): void => {
  EditorCommand.turn(editor, row.kind);
  emit("turned");
};
</script>

<template>
  <EditorMenuRows
    label="Turn into"
    :raised="raised"
    :rows="rows"
    @pick="turn"
    @place="spot = $event"
    @raise="raised = $event.id"
  />
  <EditorMenuPreview
    v-if="hovered && spot.row"
    :anchor="spot.row"
    :line="hovered.line"
    :value="turned"
    variant="turn"
  />
</template>
