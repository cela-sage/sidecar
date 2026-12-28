import { Editor, type EditorOptions } from "@tiptap/core";
import { EditorState, Selection, TextSelection } from "@tiptap/pm/state";
import { Transform } from "@tiptap/pm/transform";
import type { EditorView } from "@tiptap/pm/view";
import { h, render, type ShallowRef } from "vue";
import ComposerPill from "~/components/composer/pill.vue";
import type { PromptName } from "~/utils/composer";
import type { Typed } from "~/utils/mentions";
import {
  type PromptFence,
  PromptFlat,
  PromptNodes,
  PromptPaste,
  PromptPill,
  PromptTyped,
  readPlain,
  readPrompt,
  writePrompt,
} from "~/utils/composer/editor";

export interface PromptEditorOptions {
  element: () => HTMLElement | undefined;
  isCommand: (text: string) => boolean;
  label: () => string;
  namesIn: Ref<(said: string) => PromptName[]>;
  onKey: (event: KeyboardEvent) => boolean;
  text: Ref<string>;
}

export interface PromptEditor {
  edit: (change: (from: Typed) => Typed) => void;
  editor: Readonly<ShallowRef<Editor | undefined>>;
  focus: () => void;
  focusEnd: () => void;
  isBare: Readonly<Ref<boolean>>;
  isPlain: Readonly<Ref<boolean>>;
  typed: Readonly<ShallowRef<Typed>>;
}

const isFormatting = ({ altKey, key, metaKey, shiftKey }: KeyboardEvent): boolean =>
  metaKey && (altKey || /^[bei]$/i.test(key) || (shiftKey && /^[s78*&]$/i.test(key)));

/** An editor whose text is the markdown of what stands in it. A command's stars and dashes are part of it, so it is kept as typed. */
export const usePromptEditor = (options: PromptEditorOptions): PromptEditor => {
  const { element, isCommand, label, namesIn, onKey, text } = options;
  const editor = shallowRef<Editor>();
  const isBare = ref(true);
  const isPlain = ref(false);
  const typed = shallowRef<Typed>({ caret: 0, text: "" });
  let written = "";

  const spansIn = (said: string): PromptName[] => namesIn.value(said);

  const follow = (state: EditorState): void => {
    const { caret, text: now } = PromptTyped.of(state);
    isBare.value = PromptTyped.isBare(state.doc);
    isPlain.value = isCommand(now);
    typed.value = { caret, text: PromptFlat.of(state.doc).said };
  };

  const show = ({ state, view }: Editor, now: string): void => {
    const { plugins, schema } = state;
    const read = schema.nodeFromJSON(isCommand(now) ? readPlain(now) : readPrompt(now));
    const { doc } = PromptPill.fill(new Transform(read), { schema, spans: spansIn(PromptFlat.of(read).said) });
    written = now;
    view.updateState(EditorState.create({ doc, plugins, selection: Selection.atEnd(doc) }));
    follow(view.state);
  };

  const edit = (change: (from: Typed) => Typed): void => {
    if (!editor.value) return;
    const { state, view } = editor.value;
    view.dispatch(PromptTyped.change(state, change));
    view.focus();
  };

  const focus = (): void => editor.value?.view.focus();

  const focusEnd = (): void => {
    if (!editor.value) return;
    const { state, view } = editor.value;
    view.dispatch(state.tr.setSelection(Selection.atEnd(state.doc)).scrollIntoView());
    view.focus();
  };

  const openFence = ({ language }: PromptFence): boolean => {
    if (!editor.value) return false;
    const { $from } = editor.value.state.selection;
    return editor.value.chain().deleteRange({ from: $from.start(), to: $from.end() }).setCodeBlock({ language }).run();
  };

  const letGo = (view: EditorView): boolean => {
    const { doc, selection, tr } = view.state;
    view.dispatch(tr.setSelection(TextSelection.create(doc, selection.head)));
    return true;
  };

  const onKeyDown = (view: EditorView, event: KeyboardEvent): boolean => {
    if (event.isComposing) return false;
    if (isPlain.value) return onKey(event) || isFormatting(event);
    const fence = isPlainEnter(event) ? PromptTyped.fenceAt(view.state) : undefined;
    if (fence) return openFence(fence);
    if (event.key !== "Escape" || view.state.selection.empty) return onKey(event);
    event.stopPropagation();
    return letGo(view);
  };

  const onPaste = (view: EditorView, event: ClipboardEvent): boolean => {
    if (event.clipboardData?.files.length) return true;
    if (!isPlain.value && !PromptPaste.isCopiedLine(event)) return false;
    const { schema, tr } = view.state;
    const slice = PromptPaste.slice({ isAsIs: true, schema, text: event.clipboardData?.getData("text/plain") ?? "" });
    view.dispatch(tr.replaceSelection(slice).scrollIntoView());
    return true;
  };

  const onType = (view: EditorView, { from, said, to }: { from: number; said: string; to: number }): boolean => {
    if (isPlain.value) view.dispatch(view.state.tr.insertText(said, from, to).scrollIntoView());
    return isPlain.value;
  };

  const draw = (on: HTMLElement, said: string): (() => void) => {
    render(h(ComposerPill, { namesIn: spansIn, text: said }), on);
    return () => render(null, on); // external contract
  };

  const editorProps: EditorOptions["editorProps"] = {
    attributes: () => ({ "aria-label": label(), "aria-multiline": "true" }),
    clipboardTextParser: (said, ...[, isAsIs, { state }]) =>
      PromptPaste.slice({ isAsIs, schema: state.schema, text: said }),
    clipboardTextSerializer: (slice, { state }) => PromptPaste.copied(slice, state),
    handleDrop: (_, { dataTransfer }) => !!dataTransfer?.files.length,
    handleKeyDown: onKeyDown,
    handlePaste: onPaste,
    handleTextInput: (view, ...[from, to, said]) => onType(view, { from, said, to }),
    transformPastedHTML: PromptPaste.html,
  };

  onMounted(() => {
    editor.value = new Editor({
      editorProps,
      element: element(),
      enableInputRules: PromptNodes.TYPED,
      enablePasteRules: false,
      extensions: PromptNodes.extensions({ draw, spansIn }),
      onTransaction: ({ appendedTransactions, editor: { state }, transaction }) => {
        follow(state);
        if (![transaction, ...appendedTransactions].some(({ docChanged }) => docChanged)) return;
        written = writePrompt(state.doc.children);
        text.value = written;
      },
    });
    show(editor.value, text.value);
  });

  onBeforeUnmount(() => editor.value?.destroy());

  watch(text, (now) => {
    if (editor.value && now !== written) show(editor.value, now);
  });
  watch(label, () => editor.value?.setOptions());
  watch(namesIn, () => {
    if (!editor.value) return;
    const { state, view } = editor.value;
    const tr = PromptPill.fillTyped(state, spansIn);
    if (tr.docChanged) view.dispatch(tr.setMeta("addToHistory", false));
  });

  return { edit, editor, focus, focusEnd, isBare, isPlain, typed };
};
