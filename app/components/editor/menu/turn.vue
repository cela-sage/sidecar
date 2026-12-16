<script lang="ts" setup>
import type { Editor } from "@tiptap/core";
import { useMenuRoom, type MenuRoom } from "~/composables/editor/room";
import { EditorCommand, EditorMenu, type EditorKind, type EditorRow, type EditorRowSpot } from "~/utils/editor";

const { anchor, current, editor } = defineProps<{ anchor?: HTMLElement; current?: EditorKind; editor: Editor }>();

const emit = defineEmits<{ turned: [] }>();

const GAP = 4;
const TURNS = EditorMenu.turns();

const raised = ref(TURNS.find((row) => EditorMenu.isKind(row, current))?.id);
const spot = ref<EditorRowSpot>({ height: 0 });
const room = ref<MenuRoom>({ room: 360, side: "below" });

const hovered = computed(() => TURNS.find((row) => row.id === raised.value));
const turned = computed(() => (hovered.value ? EditorCommand.turnedOf(editor, hovered.value.kind) : undefined));

const place = (): void => {
  if (!anchor) return;
  room.value = useMenuRoom({
    anchor: anchor.getBoundingClientRect(),
    height: spot.value.height + GAP,
    inside: editor.view.dom,
  });
};

const turn = (row: EditorRow): void => {
  EditorCommand.turn(editor, row.kind);
  emit("turned");
};

watch(() => spot.value.height, place);
onMounted(place);

defineExpose({ place });
</script>

<template>
  <div class="turn" :data-side="room.side" :style="{ '--menu-room': `${room.room - GAP}px` }">
    <EditorMenuRows
      class="list"
      :current="current"
      label="Turn into"
      :raised="raised"
      :rows="TURNS"
      title="Turn into"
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
  </div>
</template>

<style scoped>
.turn {
  @apply absolute left-0;
}

.turn[data-side="below"] {
  @apply top-[calc(100%+var(--space-1))];
}

.turn[data-side="above"] {
  @apply bottom-[calc(100%+var(--space-1))];
}

.list {
  @apply w-58 transition-opacity duration-instant ease-out motion-reduce:transition-none starting:opacity-0;
}
</style>
