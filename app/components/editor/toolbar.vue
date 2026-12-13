<script lang="ts" setup>
import { Icon, TextField, Tooltip } from "@cela/design";
import { isTextSelection, type Editor } from "@tiptap/core";
import type { EditorState } from "@tiptap/pm/state";
import { BubbleMenu } from "@tiptap/vue-3/menus";
import { useEventListener } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import { useMenuRoom, type MenuRoom } from "~/composables/editor/room";
import {
  EditorCommand,
  EditorMenu,
  type EditorKind,
  type EditorMark,
  type EditorQuote,
  type EditorRow,
  type EditorRowSpot,
} from "~/utils/editor";

const { editor, onComment } = defineProps<{ editor: Editor; onComment?: (quote: EditorQuote) => void }>();

interface Button {
  icon?: "code" | "link";
  kbd?: string;
  label: string;
  letter?: string;
  mark: EditorMark;
}

const PLUGIN = "editorToolbar";
const GAP = 4;
const BUTTONS: readonly Button[] = [
  { kbd: "⌘B", label: "Bold", letter: "B", mark: "bold" },
  { kbd: "⌘I", label: "Italic", letter: "I", mark: "italic" },
  { kbd: "⌘⇧S", label: "Strikethrough", letter: "S", mark: "strike" },
  { icon: "code", kbd: "⌘E", label: "Code", mark: "code" },
  { icon: "link", label: "Link", mark: "link" },
];
const TURNS = EditorMenu.turns();

const isShown = ref(false);
const isTurning = ref(false);
const isLinking = ref(false);
const isCode = ref(false);
const href = ref("");
const raised = ref<string>();
const spot = ref<EditorRowSpot>({ height: 0, top: 0 });
const room = ref<MenuRoom>({ room: 360, side: "below" });
const bar = useTemplateRef<HTMLElement>("bar");
const kind = shallowRef<EditorKind>();
const marks = shallowRef<Partial<Record<EditorMark, boolean>>>({});
let isPressing = false;

const current = computed(() => TURNS.find((row) => EditorMenu.isKind(row, kind.value)));
const hovered = computed(() => TURNS.find((row) => row.id === raised.value));
const turned = computed(() => (hovered.value ? EditorCommand.turnedOf(editor, hovered.value.kind) : undefined));

const close = (): void => {
  isShown.value = false;
  isTurning.value = false;
  isLinking.value = false;
};

const place = (): void => {
  if (!isTurning.value || !bar.value) return;
  const anchor = bar.value.getBoundingClientRect();
  room.value = useMenuRoom({ anchor, height: spot.value.height + GAP, inside: editor.view.dom });
};

const OPTIONS = {
  flip: { padding: 8 },
  offset: 8,
  onHide: close,
  onShow: (): void => {
    isShown.value = true;
  },
  onUpdate: place,
  placement: "bottom-start" as const,
  shift: { padding: 8 },
};

const sync = (): void => {
  kind.value = EditorCommand.kindOf(editor);
  marks.value = EditorCommand.marks(editor);
  isCode.value = !!editor.state.selection.$from.parent.type.spec.code;
};

const fold = (): void => {
  isTurning.value = false;
};

const press = (): void => {
  isPressing = true;
};

const isSelected = (state: EditorState): boolean => {
  const { empty, from, to } = state.selection;
  return editor.isEditable && !empty && isTextSelection(state.selection) && !!state.doc.textBetween(from, to).length;
};

const shows = ({ element, state }: { element: HTMLElement; state: EditorState }): boolean =>
  !isPressing && (editor.view.hasFocus() || element.contains(document.activeElement)) && isSelected(state);

const tell = (meta: "hide" | "show" | "updatePosition"): void => {
  editor.view.dispatch(editor.state.tr.setMeta(PLUGIN, meta));
};

// BubbleMenu's show meta places the bar before it is visible, so the place is asked for again once it is.
const release = (): void => {
  if (!isPressing) return;
  isPressing = false;
  if (!editor.view.hasFocus() || !isSelected(editor.state)) return;
  tell("show");
  tell("updatePosition");
};

const turn = (row: EditorRow): void => {
  EditorCommand.turn(editor, row.kind);
  isTurning.value = false;
};

const toggle = (mark: EditorMark): void => {
  if (mark === "link") {
    href.value = EditorCommand.hrefOf(editor);
    isLinking.value = true;
    return;
  }
  EditorCommand.mark(editor, { mark });
};

const link = (): void => {
  EditorCommand.mark(editor, { href: href.value.trim(), mark: "link" });
  isLinking.value = false;
};

const comment = (): void => {
  onComment?.(EditorCommand.quoteOf(editor));
  tell("hide");
};

const dismiss = (): void => {
  if (!isTurning.value && !isLinking.value) return tell("hide");
  isTurning.value = false;
  isLinking.value = false;
  editor.commands.focus();
};

watch(isTurning, async (open) => {
  raised.value = open ? current.value?.id : undefined;
  await nextTick();
  place();
});

watch(() => spot.value.height, place);

useShortcuts({}, { dismiss, layer: Layer.Overlay, when: isShown });
useEventListener(window, "pointerup", release);

onMounted(() => {
  sync();
  editor.on("transaction", sync);
  editor.on("selectionUpdate", fold);
  editor.view.dom.addEventListener("pointerdown", press);
});

onBeforeUnmount(() => {
  editor.off("transaction", sync);
  editor.off("selectionUpdate", fold);
  if (!editor.isDestroyed) editor.view.dom.removeEventListener("pointerdown", press);
});
</script>

<template>
  <BubbleMenu
    class="toolbar"
    :editor="editor"
    :options="OPTIONS"
    :plugin-key="PLUGIN"
    :should-show="shows"
    :update-delay="0"
  >
    <form v-if="isLinking" class="ink-menu__list bar" @submit.prevent="link">
      <TextField v-model="href" autofocus class="field" placeholder="Paste a link, or leave it empty to remove it" />
    </form>
    <div v-else ref="bar" aria-label="Format the selection" class="ink-menu__list bar" role="toolbar">
      <template v-if="!isCode">
        <button
          v-if="current"
          :aria-expanded="isTurning"
          aria-haspopup="menu"
          class="word"
          type="button"
          @click="isTurning = !isTurning"
          @mousedown.prevent
        >
          {{ current.label }}<Icon name="chevronDown" :size="14" />
        </button>
        <span v-if="current" class="sep" />
        <Tooltip v-for="button in BUTTONS" :key="button.mark" :kbd="button.kbd" :label="button.label">
          <button
            :aria-label="button.label"
            :aria-pressed="!!marks[button.mark]"
            class="ink-iconbtn ink-iconbtn--sm mark"
            :data-mark="button.mark"
            type="button"
            @click="toggle(button.mark)"
            @mousedown.prevent
          >
            <Icon v-if="button.icon" :name="button.icon" />
            <span v-else class="letter">{{ button.letter }}</span>
          </button>
        </Tooltip>
      </template>
      <template v-if="onComment">
        <span v-if="!isCode" class="sep" />
        <button class="word" type="button" @click="comment" @mousedown.prevent>
          <Icon name="message" :size="14" />Comment
        </button>
      </template>
    </div>
    <div
      v-if="isTurning && !isLinking"
      class="turn"
      :data-side="room.side"
      :style="{ '--menu-room': `${room.room - GAP}px` }"
    >
      <EditorRows
        class="list"
        :current="kind"
        label="Turn into"
        :raised="raised"
        :rows="TURNS"
        title="Turn into"
        @pick="turn"
        @place="spot = $event"
        @raise="raised = $event.id"
      />
      <EditorPreview v-if="hovered" :line="hovered.line" :top="spot.top" :value="turned" variant="turn" />
    </div>
  </BubbleMenu>
</template>

<style scoped>
.toolbar {
  @apply z-30 transition-opacity duration-instant ease-out motion-reduce:transition-none starting:opacity-0!;
}

.bar {
  @apply relative top-auto flex min-w-0 flex-row items-center gap-0.5;
  --ink-fill: var(--surface);
}

.word {
  @apply inline-flex h-7 items-center gap-1.5 rounded-sm px-2 ink-text-body text-ink transition-colors duration-quick ease-out;
}

.word:hover,
.word[aria-expanded="true"] {
  @apply bg-line;
}

.mark {
  @apply rounded-sm;
}

.letter {
  @apply ink-text-body;
}

.mark[data-mark="bold"] .letter {
  @apply font-bold;
}

.mark[data-mark="italic"] .letter {
  @apply italic;
}

.mark[data-mark="strike"] .letter {
  @apply line-through;
}

.sep {
  @apply mx-1 h-4.5 w-px bg-line;
}

.field {
  @apply w-80;
}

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
