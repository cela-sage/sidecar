import { Monaco as InkMonaco } from "@cela/design/editor";
import { pick } from "es-toolkit";
import type * as MonacoApi from "monaco-editor";

export interface CodePane {
  api: typeof MonacoApi;
  editor: MonacoApi.editor.IStandaloneCodeEditor;
}

export interface ModelOptions {
  api: typeof MonacoApi;
  path: string;
  text: string;
}

let loading: Promise<typeof MonacoApi> | undefined;

// Monaco sends a link to a browser tab until the app hands it the Artifacts opener.
let opener = (_href: string): boolean => false;

const openLinksWith = (open: (href: string) => boolean): void => {
  opener = open;
};

export type CodeSize = "body" | "small";

const SIZES: Record<CodeSize, { fontSize: number; lineHeight: number }> = {
  body: { fontSize: 13, lineHeight: 22 },
  small: { fontSize: 12, lineHeight: 18 },
};

const look = (): MonacoApi.editor.IEditorOptions =>
  pick(InkMonaco.optionsOf(), [
    "automaticLayout",
    "fixedOverflowWidgets",
    "fontFamily",
    "lineNumbersMinChars",
    "minimap",
    "scrollBeyondLastLine",
  ]);

// Monaco measures a letter once, so the font is there before the first editor, or the cursor lands beside the letters.
const loadFont = async (): Promise<void> => {
  await document.fonts.load(`1em ${look().fontFamily}`).catch(() => []);
};

// Loaded on first use, so the editor's few megabytes never weigh on a face that does not show a file.
const load = (): Promise<typeof MonacoApi> => {
  loading ??= (async () => {
    const [monaco] = await Promise.all([InkMonaco.load(), loadFont()]);
    monaco.editor.registerLinkOpener({ open: (uri) => opener(uri.toString(true)) });
    return monaco;
  })();
  return loading;
};

let opened = 0;

/** A text no file is behind, whose name picks the language, in a folder of its own so two of one file never clash. */
const modelOf = ({ api: monaco, path, text }: ModelOptions): MonacoApi.editor.ITextModel => {
  opened += 1;
  const uri = monaco.Uri.from({ path: `/${opened}/${basename(path)}`, scheme: "inmemory" });
  return monaco.editor.createModel(text, InkMonaco.languageOf(path), uri);
};

const goTo = (editor: MonacoApi.editor.ICodeEditor, lineNumber: number): void => {
  editor.setPosition({ column: 1, lineNumber });
  editor.revealLineInCenterIfOutsideViewport(lineNumber);
};

export const Monaco = { SIZES, goTo, languageOf: InkMonaco.languageOf, load, look, modelOf, openLinksWith };
