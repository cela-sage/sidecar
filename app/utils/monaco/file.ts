import type * as MonacoApi from "monaco-editor";

/** The text of a file, and nothing while the editor still holds another one or none. */
const textOf = (editor: MonacoApi.editor.ICodeEditor, file: string): string | undefined => {
  const model = editor.getModel();
  const { fsPath = "", scheme } = model?.uri ?? {};
  const isIts = scheme === "file" ? fsPath === file : basename(fsPath) === basename(file);
  return isIts ? model?.getValue() : undefined;
};

export const EditorFile = { textOf };
