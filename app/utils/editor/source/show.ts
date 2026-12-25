import type { Editor } from "@tiptap/core";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { EditorBlocks, type Opened } from "./blocks.ts";

// The file is no edit, so a fresh state holds it, which no plugin rewrites and undo can't take back.
const show = (editor: Editor, opened: Opened): void => {
  const { from, to } = editor.state.selection;
  const doc = editor.schema.nodeFromJSON(EditorBlocks.doc(opened));
  const end = doc.content.size;
  const selection = TextSelection.between(doc.resolve(Math.min(from, end)), doc.resolve(Math.min(to, end)));
  editor.view.updateState(EditorState.create({ doc, plugins: editor.state.plugins, selection }));
  editor.chain().setMeta("addToHistory", false).setMeta("preventUpdate", true).run();
  editor.setEditable(true, false);
};

export const EditorShow = { show };
