import type { CodePane } from "~/utils/editor/code/monaco";
import type { WorkstreamText } from "./text";

export interface ImagePasteOptions {
  pane: Ref<CodePane | undefined>;
  slug: () => string;
  text: Pick<WorkstreamText, "failure" | "isHeld">;
}

const ALT = "Pasted image";

/** Uploads each image pasted into a workstream, and writes its link where the cursor is with its alt text selected. */
export const useImagePaste = ({
  pane,
  slug,
  text: { failure, isHeld },
}: ImagePasteOptions): ((event: ClipboardEvent) => Promise<void>) => {
  const { run: upload } = useAction(api.artifact.upload);

  const insert = (link: string): void => {
    const model = pane.value?.editor.getModel();
    const at = pane.value?.editor.getSelection();
    if (!pane.value || !model || !at) return;
    const { api: monaco, editor } = pane.value;
    const isUnder = at.startLineNumber > 1 && !!model.getLineContent(at.startLineNumber - 1).trim();
    const isOver = !!model
      .getLineContent(at.startLineNumber)
      .slice(at.endColumn - 1)
      .trim();
    const lead = isUnder ? "\n" : "";
    const before = at.startColumn > 1 ? "\n\n" : lead;
    const text = `${before}![${ALT}](${link})${isOver ? "\n\n" : "\n"}`;
    editor.executeEdits("paste", [{ forceMoveMarkers: true, range: at, text }]);
    const row = at.startLineNumber + before.length;
    const column = (before ? 1 : at.startColumn) + 2;
    editor.setSelection(new monaco.Range(row, column, row, column + ALT.length));
  };

  return async (event) => {
    const images = [...(event.clipboardData?.files ?? [])].filter((file) => file.type.startsWith("image/"));
    if (!images.length || isHeld.value) return;
    event.preventDefault();
    event.stopPropagation();
    failure.value = undefined;
    for (const image of images) {
      const got = await upload(slug(), image).catch((error: unknown) => {
        failure.value = failLine(error, "The image did not upload.");
        return undefined;
      });
      if (got) insert(got.link);
    }
  };
};
