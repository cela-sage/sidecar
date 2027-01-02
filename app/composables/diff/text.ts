import type * as MonacoApi from "monaco-editor";
import type { ReviewFile } from "~~/shared/types/review";

interface Base {
  ending: string;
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
  conversation: () => string | undefined;
  file: () => ReviewFile;
  isReadonly: () => boolean;
  onDirty: (isDirty: boolean) => void;
}

export interface DiffText {
  dispose: () => void;
  failure: Ref<string | undefined>;
  isDirty: Ref<boolean>;
  isEditable: ComputedRef<boolean>;
  open: (pane: DiffPane) => void;
  save: () => Promise<void>;
}

// Module-wide, so an unsaved edit outlives switching files.
const drafts = new Map<string, { base: Base; text: string }>();

const textOf = (lines: readonly string[]): string => lines.join("\n");

const baseOf = ({ current, ending = "", hash }: ReviewFile): Base => ({ ending, hash, text: textOf(current) });

export const useDiffText = ({ conversation, file, isReadonly, onDirty }: DiffTextOptions): DiffText => {
  const toasts = $toasts();
  const { isPending: isSaving, run: saveFile } = useAction(api.file.save);
  const failure = ref<string>();
  const isDirty = ref(false);
  const isEditable = computed(() => !isReadonly() && !file().isDeleted);
  let base = baseOf(file());
  let models: Models | undefined;

  const markDirty = (): void => {
    isDirty.value = !!models && models.modified.getValue() !== base.text;
  };

  const followDisk = ({ modified, original }: Models): void => {
    const { original: before } = file();
    if (original.getValue() !== textOf(before)) original.setValue(textOf(before));
    const next = baseOf(file());
    const mine = modified.getValue();
    if (mine === base.text || mine === next.text) {
      base = next;
      if (mine !== next.text) modified.setValue(next.text);
    }
    markDirty();
  };

  const open = ({ api, diff }: DiffPane): void => {
    const { current, original, path } = file();
    const draft = isReadonly() ? undefined : drafts.get(path);
    if (draft) base = draft.base;
    models = {
      modified: Monaco.modelOf({ api, path, text: draft?.text ?? textOf(current) }),
      original: Monaco.modelOf({ api, path, text: textOf(original) }),
    };
    models.modified.onDidChangeContent(markDirty);
    diff.setModel(models);
    followDisk(models);
  };

  const save = async (): Promise<void> => {
    const { path } = file();
    const at = conversation();
    if (!models || !at || !base.hash || !isEditable.value || !isDirty.value || isSaving.value) return;
    const text = models.modified.getValue();
    failure.value = undefined;
    const asked = saveFile(at, { base: base.hash, path, text: text + base.ending });
    const got = await FileSaves.outcomeOf(asked, "Undo your edit to load it.");
    if ("refusal" in got) {
      failure.value = got.refusal;
      return;
    }
    base = { ...base, hash: got.hash, text };
    markDirty();
    toasts.show(`Saved ${basename(path)}`);
  };

  const dispose = (): void => {
    if (!isReadonly()) {
      onDirty(false);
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
    if (!isReadonly()) onDirty(dirty);
  });

  return { dispose, failure, isDirty, isEditable, open, save };
};
