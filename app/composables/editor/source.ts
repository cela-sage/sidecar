import type { NodeViewProps } from "@tiptap/core";

export interface SourceView {
  edit: () => void;
  hide: () => void;
  isShown: Ref<boolean>;
}

// A block drawn from its source opens with the source hidden, and the caret reaching the source by any key shows it.
export const useSourceView = (view: NodeViewProps): SourceView => {
  const isShown = ref(false);

  const isCaretIn = (): boolean => {
    const at = view.getPos();
    const { from, to } = view.editor.state.selection;
    return typeof at === "number" && from > at && to < at + view.node.nodeSize;
  };

  const follow = (): void => {
    if (isCaretIn()) isShown.value = true;
  };

  const hide = (): void => {
    isShown.value = false;
    if (isCaretIn()) view.editor.commands.blur();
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
