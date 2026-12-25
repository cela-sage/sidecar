import type { NodeViewProps } from "@tiptap/core";
import { EditorCaret } from "./caret.ts";

export interface SourceView {
  edit: () => void;
  hide: () => void;
  isShown: Ref<boolean>;
}

// A block drawn from its source opens with the source hidden, and the caret reaching the source by any key shows it.
export const useSourceView = (view: NodeViewProps): SourceView => {
  const isShown = ref(false);

  const follow = (): void => {
    if (EditorCaret.isIn(view)) isShown.value = true;
  };

  const hide = (): void => {
    isShown.value = false;
    if (EditorCaret.isIn(view)) view.editor.commands.blur();
  };

  const edit = (): void => {
    const at = view.getPos();
    if (!view.editor.isEditable || typeof at !== "number") return;
    isShown.value = true;
    view.editor.commands.focus(at + view.node.nodeSize - 1);
  };

  onMounted(() => view.editor.on("selectionUpdate", follow));

  onBeforeUnmount(() => view.editor.off("selectionUpdate", follow));

  return { edit, hide, isShown };
};
