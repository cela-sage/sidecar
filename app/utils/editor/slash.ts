import type { Range } from "@tiptap/core";
import { Plugin, PluginKey, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

export interface EditorSlashState {
  query: string;
  range: Range;
}

export type EditorSlashKey = "ArrowDown" | "ArrowUp" | "Enter" | "Tab";

interface Step {
  prev?: EditorSlashState;
  state: EditorState;
}

const key = new PluginKey<EditorSlashState | undefined>("editorSlash");

const CLOSE = "close";

const KEYS = new Set<string>(["ArrowDown", "ArrowUp", "Enter", "Tab"]);

const isSlashKey = (name: string): name is EditorSlashKey => KEYS.has(name);

const HINT = { "data-slash-hint": "Type to filter" };

const hintOf = (state: EditorState): DecorationSet | undefined => {
  const at = key.getState(state);
  const line = at && !at.query ? state.doc.nodeAt(at.range.from - 1) : undefined;
  if (!at || !line) return undefined;
  const from = at.range.from - 1;
  return DecorationSet.create(state.doc, [Decoration.node(from, from + line.nodeSize, HINT)]);
};

const next = (tr: Transaction, { prev, state }: Step): EditorSlashState | undefined => {
  const { $from, empty } = state.selection;
  if (tr.getMeta(key) === CLOSE || !empty || $from.parent.type.name !== "paragraph") return undefined;
  const text = $from.parent.textContent;
  const from = $from.start();
  const opens = prev ? tr.mapping.map(prev.range.from) === from : tr.docChanged && text === "/";
  if (!opens || !text.startsWith("/") || $from.parentOffset < 1) return undefined;
  return { query: text.slice(1, $from.parentOffset), range: { from, to: $from.pos } };
};

const plugin = (onKey: (name: EditorSlashKey) => boolean): Plugin<EditorSlashState | undefined> =>
  new Plugin<EditorSlashState | undefined>({
    key,
    state: {
      init: () => undefined,
      apply: (...[tr, prev, , state]) => next(tr, { prev, state }),
    },
    props: {
      decorations: hintOf,
      handleKeyDown: (view, event) => {
        if (!key.getState(view.state) || !isSlashKey(event.key) || event.shiftKey) return false;
        return onKey(event.key);
      },
    },
  });

const stateOf = (state: EditorState): EditorSlashState | undefined => key.getState(state);

const closed = (tr: Transaction): Transaction => tr.setMeta(key, CLOSE);

export const EditorSlash = { closed, key, plugin, stateOf };
