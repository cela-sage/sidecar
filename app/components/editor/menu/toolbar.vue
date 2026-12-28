<script lang="ts" setup>
import { Button, Icon, IconButton, TextField, Tooltip } from "@cela/design";
import { isTextSelection, type Editor } from "@tiptap/core";
import { NodeSelection, type EditorState } from "@tiptap/pm/state";
import { BubbleMenu } from "@tiptap/vue-3/menus";
import { useEventListener } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import { EditorCommand, EditorMenu, type EditorKind, type EditorMark } from "~/utils/editor";

const { editor, home, isOff, kinds, onComment } = defineProps<{
  editor: Editor;
  home?: HTMLElement;
  isOff?: boolean;
  kinds?: readonly EditorKind[];
  onComment?: () => void;
}>();

interface Button {
  icon?: "code" | "link";
  kbd?: string;
  label: string;
  letter?: string;
  mark: EditorMark;
}

const PLUGIN = "editorToolbar";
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
const canFormat = ref(false);
const href = ref("");
const kind = shallowRef<EditorKind>();
const marks = shallowRef<Partial<Record<EditorMark, boolean>>>({});
let isPressing = false;

const current = computed(() => TURNS.find((row) => EditorMenu.isKind(row, kind.value)));

const close = (): void => {
  isShown.value = false;
  isTurning.value = false;
  isLinking.value = false;
};

const OPTIONS = {
  flip: { padding: 8 },
  offset: 8,
  onHide: close,
  onShow: (): void => {
    isShown.value = true;
  },
  placement: "top-start" as const,
  shift: { padding: 8 },
};

const sync = (): void => {
  kind.value = EditorCommand.kindOf(editor);
  marks.value = EditorCommand.marks(editor);
  const { selection } = editor.state;
  canFormat.value = isTextSelection(selection) && !selection.$from.parent.type.spec.code;
};

const fold = (): void => {
  isTurning.value = false;
};

const press = (): void => {
  isPressing = true;
};

const isSelected = ({ doc, selection }: EditorState): boolean => {
  if (!editor.isEditable || isOff || selection.empty) return false;
  if (selection instanceof NodeSelection) return !!onComment;
  return isTextSelection(selection) && !!doc.textBetween(selection.from, selection.to).length;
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
  onComment?.();
  tell("hide");
};

const dismiss = (): void => {
  if (!isTurning.value && !isLinking.value) return tell("hide");
  isTurning.value = false;
  isLinking.value = false;
  editor.commands.focus();
};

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
    :append-to="home"
    class="toolbar"
    :editor="editor"
    :options="OPTIONS"
    :plugin-key="PLUGIN"
    :should-show="shows"
    :update-delay="0"
  >
    <form v-if="isLinking" class="ink-menu__list bar" @submit.prevent.stop="link">
      <TextField v-model="href" autofocus class="field" placeholder="Paste a link, or leave it empty to remove it" />
    </form>
    <div v-else aria-label="Format the selection" class="ink-menu__list bar" role="toolbar">
      <template v-if="canFormat">
        <Popover
          v-if="current && !kinds"
          v-model:open="isTurning"
          align="start"
          label="Turn into"
          placement="bottom"
          :width="58"
        >
          <template #trigger="{ open }">
            <Button
              :aria-expanded="open"
              aria-haspopup="menu"
              class="word"
              size="sm"
              variant="ghost"
              @mousedown.prevent
            >
              {{ current.label }}
              <Icon name="chevronDown" :size="14" />
            </Button>
          </template>
          <EditorMenuTurn :current="kind" :editor="editor" @turned="fold" />
        </Popover>
        <span v-if="current && !kinds" class="sep" />
        <Tooltip v-for="button in BUTTONS" :key="button.mark" :kbd="button.kbd" :label="button.label">
          <IconButton
            class="mark"
            :data-mark="button.mark"
            :label="button.label"
            :pressed="!!marks[button.mark]"
            size="sm"
            @click="toggle(button.mark)"
            @mousedown.prevent
          >
            <Icon v-if="button.icon" :name="button.icon" />
            <span v-else class="letter">{{ button.letter }}</span>
          </IconButton>
        </Tooltip>
      </template>
      <template v-if="kinds">
        <span v-if="canFormat" class="sep" />
        <EditorMenuKinds :current="kind" :editor="editor" :kinds="kinds" />
      </template>
      <template v-if="onComment">
        <span v-if="canFormat" class="sep" />
        <Button class="word" size="sm" variant="ghost" @click="comment" @mousedown.prevent>
          <Icon name="message" :size="14" />
          Comment
        </Button>
      </template>
    </div>
  </BubbleMenu>
</template>

<style scoped>
.toolbar {
  @apply z-50 transition-opacity duration-instant ease-out motion-reduce:transition-none starting:opacity-0!;
}

.bar {
  @apply relative top-auto flex min-w-0 flex-row items-center gap-0.5;
  --ink-fill: var(--surface);
}

.word[aria-expanded="true"] {
  @apply text-ink;
  background: var(--ink-fill, var(--surface-raised));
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
</style>
