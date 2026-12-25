import type { NodeViewProps } from "@tiptap/core";

/** Whether the caret or the selection sits inside the block a node view draws. */
const isIn = ({ editor, getPos, node }: NodeViewProps): boolean => {
  const at = getPos();
  const { from, to } = editor.state.selection;
  return typeof at === "number" && from > at && to < at + node.nodeSize;
};

export const EditorCaret = { isIn };
