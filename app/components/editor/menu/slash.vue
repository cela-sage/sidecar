<script lang="ts" setup>
import { posToDOMRect, type Editor } from "@tiptap/core";
import type { EditorState } from "@tiptap/pm/state";
import { BubbleMenu } from "@tiptap/vue-3/menus";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import { useMenuRoom, type MenuRoom } from "~/composables/editor/room";
import {
  EditorCommand,
  EditorMenu,
  EditorSlash,
  type EditorRow,
  type EditorRowSpot,
  type EditorSlashKey,
  type EditorSlashState,
} from "~/utils/editor";

const { editor } = defineProps<{ editor: Editor }>();

const MENU = "editorSlashMenu";
const GAP = 4;

const slash = shallowRef<EditorSlashState>();
const raised = ref<string>();
const spot = ref<EditorRowSpot>({ height: 0 });
const room = ref<MenuRoom>({ room: 360, side: "below" });
const caretHeight = ref(0);

const rows = computed(() => (slash.value ? EditorMenu.slash(slash.value.query) : []));
const row = computed(() => rows.value.find((one) => one.id === raised.value) ?? rows.value[0]);
const isOpen = computed(() => rows.value.length > 0);

const caretRect = (): DOMRect => {
  const from = EditorSlash.stateOf(editor.state)?.range.from ?? editor.state.selection.from;
  return posToDOMRect(editor.view, from, from + 1);
};

const place = (): void => {
  if (!slash.value) return;
  const anchor = caretRect();
  caretHeight.value = anchor.height;
  room.value = useMenuRoom({ anchor, height: spot.value.height + GAP, inside: editor.view.dom });
};

const sync = (): void => {
  slash.value = EditorSlash.stateOf(editor.state);
  place();
};

const OPTIONS = { flip: false, offset: 0, onUpdate: place, placement: "bottom-start" as const, shift: false };

const pick = (picked: EditorRow): void => {
  EditorCommand.insert(editor, { kind: picked.kind, range: slash.value?.range });
};

const step = (by: number): void => {
  const list = rows.value;
  const at = list.findIndex((one) => one.id === row.value?.id);
  raised.value = list[(at + by + list.length) % list.length]?.id;
};

const choose = (): void => {
  if (row.value) pick(row.value);
};

const KEYS: Record<EditorSlashKey, () => void> = {
  ArrowDown: () => step(1),
  ArrowUp: () => step(-1),
  Enter: choose,
  Tab: choose,
};

const onKey = (name: EditorSlashKey): boolean => {
  if (!isOpen.value) return false;
  KEYS[name]();
  return true;
};

// BubbleMenu looks again only on a change to the text or the selection, so closing tells it to hide in the same step.
const close = (): void => {
  editor.view.dispatch(EditorSlash.closed(editor.state.tr).setMeta(MENU, "hide"));
};

const shows = ({ state }: { state: EditorState }): boolean => {
  const at = EditorSlash.stateOf(state);
  return !!at && editor.isEditable && EditorMenu.slash(at.query).length > 0;
};

const caret = (): { getBoundingClientRect: () => DOMRect; getClientRects: () => DOMRect[] } => {
  const rect = caretRect();
  return { getBoundingClientRect: () => rect, getClientRects: () => [rect] };
};

watch(() => spot.value.height, place);

watch(
  () => slash.value?.query,
  () => {
    raised.value = rows.value[0]?.id;
  },
);

useShortcuts({}, { dismiss: close, layer: Layer.Overlay, when: isOpen });

onMounted(() => {
  editor.registerPlugin(EditorSlash.plugin(onKey), (plugin, plugins) => [plugin, ...plugins]);
  editor.on("transaction", sync);
});

onBeforeUnmount(() => {
  editor.off("transaction", sync);
  if (!editor.isDestroyed) editor.unregisterPlugin(EditorSlash.key);
});
</script>

<template>
  <BubbleMenu
    class="slash"
    :data-side="room.side"
    :editor="editor"
    :get-referenced-virtual-element="caret"
    :options="OPTIONS"
    :plugin-key="MENU"
    :should-show="shows"
    :style="{ '--caret-h': `${caretHeight}px`, '--menu-room': `${room.room - GAP}px` }"
    :update-delay="0"
  >
    <div class="panel">
      <EditorMenuRows
        class="list"
        has-heads
        has-keys
        label="Insert a block"
        :raised="row?.id"
        :rows="rows"
        @pick="pick"
        @place="spot = $event"
        @raise="raised = $event.id"
      />
      <EditorMenuPreview
        v-if="row && spot.row"
        :anchor="spot.row"
        :line="row.line"
        :value="row.preview"
        variant="catalog"
      />
    </div>
  </BubbleMenu>
</template>

<style scoped>
.slash {
  @apply z-50 transition-opacity duration-instant ease-out motion-reduce:transition-none starting:opacity-0!;
}

.panel {
  @apply absolute left-0;
}

.slash[data-side="below"] .panel {
  @apply top-1;
}

.slash[data-side="above"] .panel {
  @apply bottom-[calc(var(--caret-h)+var(--space-1))];
}

.list {
  @apply w-70;
}
</style>

<style>
.tiptap [data-slash-hint]::after {
  @apply pointer-events-none text-ink-tertiary content-[attr(data-slash-hint)];
}
</style>
