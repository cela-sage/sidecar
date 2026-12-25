import type * as MonacoApi from "monaco-editor";
import type { ReviewFile } from "~~/shared/types/review";

interface Base {
  hash?: string;
  text: string;
}

interface Models {
  modified: MonacoApi.editor.ITextModel;
  original: MonacoApi.editor.ITextModel;
}

export interface DiffPane {
  api: typeof MonacoApi;
  diff: MonacoApi.editor.IStandaloneDiffEditor;
}

export interface DiffTextOptions {
  file: () => ReviewFile;
  isReadonly: () => boolean;
}

export interface DiffText {
  /** Lets go of the text, and keeps an edit that was not saved for the next time its file opens. */
  dispose: () => void;
  failure: Ref<string | undefined>;
  isDirty: Ref<boolean>;
  isEditable: ComputedRef<boolean>;
  open: (pane: DiffPane) => void;
  save: () => Promise<void>;
}

// Module-wide, so an unsaved edit outlives switching files.
const drafts = new Map<string, { base: Base; text: string }>();

// Module-wide too, so two cards of one file never share a model URI.
let opened = 0;

const textOf = (lines: readonly string[]): string => lines.join("\n");

/** The two texts of a diff, and the edit of the right one until it is saved. */
export const useDiffText = ({ file, isReadonly }: DiffTextOptions): DiffText => {
  const sidecar = $sidecar();
  const review = $review();
  const toasts = $toasts();
  const { isPending: isSaving, run: saveFile } = useAction(api.file.save);
  const failure = ref<string>();
  const isDirty = ref(false);
  const isEditable = computed(() => !isReadonly() && !file().isDeleted);
  let base: Base = { hash: file().hash, text: textOf(file().current) };
  let models: Models | undefined;

  const markDirty = (): void => {
    isDirty.value = !!models && models.modified.getValue() !== base.text;
  };

  // A draft is kept over what the disk now says, and the save that follows is refused until the edit is undone.
  const followDisk = ({ modified, original }: Models): void => {
    const { current, hash, original: before } = file();
    if (original.getValue() !== textOf(before)) original.setValue(textOf(before));
    const next = textOf(current);
    const mine = modified.getValue();
    if (mine === base.text || mine === next) {
      base = { hash, text: next };
      if (mine !== next) modified.setValue(next);
    }
    markDirty();
  };

  // The URI's extension picks the language, and a sequence keeps two cards of one file apart.
  const open = ({ api: monaco, diff }: DiffPane): void => {
    const { current, original, path } = file();
    const draft = isReadonly() ? undefined : drafts.get(path);
    if (draft) base = draft.base;
    opened += 1;
    const modelOf = (side: string, text: string): MonacoApi.editor.ITextModel => {
      const uri = monaco.Uri.from({ path: `/${side}-${opened}/${basename(path)}`, scheme: "inmemory" });
      return monaco.editor.createModel(text, Monaco.languageOf(path), uri);
    };
    models = {
      modified: modelOf("modified", draft?.text ?? textOf(current)),
      original: modelOf("original", textOf(original)),
    };
    models.modified.onDidChangeContent(markDirty);
    diff.setModel(models);
    followDisk(models);
  };

  const save = async (): Promise<void> => {
    const { path } = file();
    const conversation = sidecar.sessionKey;
    if (!models || !conversation || !base.hash || !isEditable.value || !isDirty.value || isSaving.value) return;
    const text = models.modified.getValue();
    failure.value = undefined;
    const asked = saveFile(conversation, { base: base.hash, path, text });
    const got = await FileSaves.outcomeOf(asked, "Undo your edit to load it.");
    if ("refusal" in got) {
      failure.value = got.refusal;
      return;
    }
    base = { hash: got.hash, text };
    markDirty();
    toasts.show(`Saved ${basename(path)}`);
  };

  const dispose = (): void => {
    if (!isReadonly()) {
      review.isDirty = false;
      drafts.delete(file().path);
    }
    if (isDirty.value && models) drafts.set(file().path, { base, text: models.modified.getValue() });
    models?.original.dispose();
    models?.modified.dispose();
  };

  watch(
    () => [file().original, file().current],
    () => models && followDisk(models),
  );
  watch(isDirty, (dirty) => {
    if (!isReadonly()) review.isDirty = dirty;
  });

  return { dispose, failure, isDirty, isEditable, open, save };
};
