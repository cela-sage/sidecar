import { useDebounceFn } from "@vueuse/core";
import type { CodePane } from "~/utils/editor/code/monaco";
import type { FileContent } from "~~/shared/types/file";

type Shown = Extract<FileContent, { text: string }>;

export interface WorkstreamTextOptions {
  onSaved: (at: string) => void;
  pane: Ref<CodePane | undefined>;
  slug: () => string;
}

export interface WorkstreamText {
  discard: () => Promise<void>;
  /** What is written now. */
  draft: Ref<string>;
  failure: Ref<string | undefined>;
  /** True while a proposal waits on the user, so nothing is saved by itself or pasted. */
  isHeld: Ref<boolean>;
  isStale: Ref<boolean>;
  /** Whether the page holds words the disk does not. */
  isUnsaved: () => boolean;
  /** Reads the disk again, whose words the next save stands on. */
  pull: () => Promise<Shown | undefined>;
  save: () => Promise<boolean>;
  edited: () => void;
}

const SAVE_MS = 800;

/** A workstream's markdown as it is written, saved a moment after each edit. */
export const useWorkstreamText = ({ onSaved, pane, slug }: WorkstreamTextOptions): WorkstreamText => {
  const { run: readSource } = useAction(api.artifact.source);
  const { run: saveSource } = useAction(api.artifact.save);
  const draft = ref("");
  const failure = ref<string>();
  const isHeld = ref(false);
  const isStale = ref(false);
  let disk: Shown | undefined;
  let saving: Promise<boolean> = Promise.resolve(true);

  const pull = async (): Promise<Shown | undefined> => {
    const got = await readSource(slug()).catch(() => undefined);
    if (!got || !("text" in got)) return undefined;
    disk = got;
    return got;
  };

  // The text is taken by the caller, since an unmount disposes the model before the queued write runs.
  const write = async (previous: Promise<boolean>, text: string): Promise<boolean> => {
    await previous;
    if (!disk || text === disk.text) return true;
    failure.value = undefined;
    const got = await FileSaves.outcomeOf(saveSource(slug(), { base: disk.hash, text }));
    if ("refusal" in got) {
      isStale.value ||= got.isStale;
      failure.value = got.refusal;
      return false;
    }
    isStale.value = false;
    disk = { ...disk, hash: got.hash, text };
    onSaved(When.clock(Date.now()));
    return true;
  };

  const save = (): Promise<boolean> => {
    const model = pane.value?.editor.getModel();
    if (model) saving = write(saving, model.getValue());
    return saving;
  };

  const autosave = useDebounceFn(() => {
    if (!isHeld.value) void save();
  }, SAVE_MS);

  const edited = (): void => {
    draft.value = pane.value?.editor.getModel()?.getValue() ?? "";
    void autosave();
  };

  const discard = async (): Promise<void> => {
    const got = await pull();
    if (!got) return;
    pane.value?.editor.getModel()?.setValue(got.text);
    isStale.value = false;
    failure.value = undefined;
  };

  const isUnsaved = (): boolean => pane.value?.editor.getModel()?.getValue() !== disk?.text;

  return { discard, draft, failure, isHeld, isStale, isUnsaved, pull, save, edited };
};
