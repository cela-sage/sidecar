import { Monaco as InkMonaco } from "@cela/design/editor";
import { pick } from "es-toolkit";
import type * as MonacoApi from "monaco-editor";

/** An editor on the page, with the Monaco it was made by. */
export interface CodePane {
  api: typeof MonacoApi;
  editor: MonacoApi.editor.IStandaloneCodeEditor;
}

let loading: Promise<typeof MonacoApi> | undefined;

// Monaco sends a link to a browser tab until the app hands it the Artifacts opener.
let opener = (_href: string): boolean => false;

const openLinksWith = (open: (href: string) => boolean): void => {
  opener = open;
};

// What every code editor in Sidecar shares, whatever it is opened for.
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

export const Monaco = { languageOf: InkMonaco.languageOf, load, look, openLinksWith };
