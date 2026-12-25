import { useResizeObserver } from "@vueuse/core";
import type * as MonacoApi from "monaco-editor";
import type { TunePhase } from "~/components/workstream/tune.vue";
import type { CodePane } from "~/utils/editor/code/monaco";
import { SideZones } from "~/utils/monaco/side-zones";
import type { WorkstreamText } from "./text";

export interface Tune {
  phase: TunePhase;
  first: number;
  last: number;
  paragraph: string;
  selection: string;
  scope: string;
  sections: string[];
  instruction: string;
  proposal?: string;
  id?: string;
  failure?: string;
}

export interface TuneOptions {
  pane: Ref<CodePane | undefined>;
  slug: () => string;
  text: Pick<WorkstreamText, "isHeld" | "pull" | "save">;
}

export interface Tuning {
  attach: (pane: CodePane) => void;
  /** Lets go of the paragraph, and takes back a proposal nobody kept. */
  cancel: () => Promise<void>;
  close: () => void;
  open: () => void;
  /** The file with the proposal in it, which the page beside shows until it is settled. */
  pending: Ref<string | undefined>;
  run: () => Promise<void>;
  settle: (action: "accept" | "revert") => Promise<void>;
  stop: () => void;
  tune: Ref<Tune | undefined>;
  /** How many words the paragraph has and how many the proposal would leave. */
  words: ComputedRef<[number, number] | undefined>;
  /** Where the box is drawn, under the paragraph it tunes. */
  zone: HTMLElement;
}

const ZONE = "tune";

/** Has the assistant rewrite a paragraph of a workstream, which the user then keeps or takes back. */
export const useTune = ({ pane, slug, text }: TuneOptions): Tuning => {
  const toasts = $toasts();
  const { run: edit } = useAction(api.artifact.edit);
  const { run: askModel } = useAction(api.model.fast);
  const tune = ref<Tune>();
  const pending = ref<string>();
  const zone = document.createElement("div");
  zone.className = "side-zone";
  zone.dataset.surface = "task";
  let zones: SideZones | undefined;
  let marks: MonacoApi.editor.IEditorDecorationsCollection | undefined;
  let asking: AbortController | undefined;

  const words = computed((): [number, number] | undefined => {
    const { paragraph = "", proposal } = tune.value ?? {};
    return proposal ? [Paragraphs.wordsIn(paragraph), Paragraphs.wordsIn(proposal)] : undefined;
  });

  const rangeOf = ({ first, last }: Tune): MonacoApi.Range | undefined => {
    const model = pane.value?.editor.getModel();
    return pane.value && model ? new pane.value.api.Range(first, 1, last, model.getLineMaxColumn(last)) : undefined;
  };

  const mark = (className?: string): void => {
    const range = tune.value && rangeOf(tune.value);
    marks?.set(className && range ? [{ options: { inlineClassName: className }, range }] : []);
  };

  const close = (): void => {
    asking?.abort();
    zones?.remove(ZONE);
    zones?.light([]);
    marks?.clear();
    pane.value?.editor.updateOptions({ readOnly: false });
    text.isHeld.value = false;
    tune.value = undefined;
    pending.value = undefined;
    pane.value?.editor.focus();
  };

  const open = (): void => {
    const model = pane.value?.editor.getModel();
    const at = pane.value?.editor.getSelection();
    if (!model || !at) return;
    const lines = model.getLinesContent();
    const touched = Paragraphs.touched({ lines, from: at.startLineNumber, to: at.endLineNumber });
    const [first] = touched;
    const last = touched.at(-1);
    if (!first || !last) return toasts.show("Put the cursor in a paragraph to tune it");
    if (first.text.startsWith("<!--")) return toasts.show("That is the stamp or the comments, not a paragraph");
    const from = Paragraphs.sectionOf(lines, first.first);
    const to = Paragraphs.sectionOf(lines, last.first);
    tune.value = {
      phase: touched.length > 1 ? "split" : "typed",
      first: first.first,
      last: last.last,
      paragraph: first.text,
      selection: model.getValueInRange(at) || first.text,
      scope: from ?? "this",
      sections: from && to && from !== to ? [from, to] : ["one paragraph", "the next"],
      instruction: "",
    };
    zones?.place({ id: ZONE, afterLine: last.last, host: zone });
    zones?.light([{ isPointed: false, lines: [first.first, last.last] }]);
  };

  const run = async (): Promise<void> => {
    const held = tune.value;
    if (!held || held.phase !== "typed" || !held.instruction.trim()) return;
    held.phase = "tuning";
    held.failure = undefined;
    mark("monaco-tune-dim");
    const isLeft = (): boolean => tune.value !== held || held.phase !== "tuning";
    const back = (reason?: string): void => {
      if (reason) held.failure = reason;
      if (tune.value !== held) return;
      held.phase = "typed";
      mark();
    };
    if (!(await text.save())) return back();
    const { signal } = (asking = new AbortController());
    const { instruction, paragraph, selection } = held;
    const asked = askModel({ context: paragraph, instruction, selection, task: "tune" }, signal);
    const reply = await asked.catch((error: unknown) => {
      if (!signal.aborted) back(failLine(error, "The assistant could not tune that."));
      return undefined;
    });
    if (isLeft() || !reply) return;
    if (reply.kind !== "edit") return back("The assistant answered instead of tuning.");
    const proposal = reply.replacement.trim().replace(/\n\s*\n+/g, "\n");
    const applied = await edit(slug(), { action: "apply", replacement: proposal, selection: paragraph }).catch(
      (error: unknown) => back(failLine(error, "The tuned paragraph could not be placed.")),
    );
    if (!applied?.id) return;
    if (isLeft()) return void edit(slug(), { action: "revert", id: applied.id });
    pending.value = (await text.pull())?.text;
    text.isHeld.value = true;
    Object.assign(held, { id: applied.id, phase: "proposed", proposal });
    pane.value?.editor.updateOptions({ readOnly: true });
    mark("monaco-tune-old");
  };

  const stop = (): void => {
    asking?.abort();
    if (tune.value?.phase !== "tuning") return;
    tune.value.phase = "typed";
    mark();
  };

  const settle = async (action: "accept" | "revert"): Promise<void> => {
    const held = tune.value;
    if (!held?.id) return close();
    held.failure = undefined;
    const settled = await edit(slug(), { action, id: held.id }).catch((error: unknown) => {
      held.failure = failLine(error, "That change could not be settled.");
      return undefined;
    });
    if (!settled) return;
    const got = await text.pull();
    const editor = pane.value?.editor;
    editor?.updateOptions({ readOnly: false });
    const range = rangeOf(held);
    if (action === "accept" && range && held.proposal) editor?.executeEdits("tune", [{ range, text: held.proposal }]);
    const model = editor?.getModel();
    if (got && model && model.getValue() !== got.text) model.setValue(got.text);
    close();
  };

  const cancel = async (): Promise<void> => {
    if (tune.value?.phase === "proposed") await settle("revert");
    else close();
  };

  const attach = (on: CodePane): void => {
    zones = SideZones.attach(on);
    marks = on.editor.createDecorationsCollection();
  };

  useResizeObserver(zone, ([entry]) => zones?.fit(ZONE, Math.ceil(entry?.borderBoxSize[0]?.blockSize ?? 0)));

  onBeforeUnmount(() => {
    asking?.abort();
    zones?.dispose();
  });

  return { attach, cancel, close, open, pending, run, settle, stop, tune, words, zone };
};
