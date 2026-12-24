import type { ComputedRef, MaybeRefOrGetter, Ref } from "vue";
import z from "zod";
import type { FramedPage } from "~/composables/frame";
import type { Maybe } from "~/composables/conversation/list";
import { Json } from "~~/lib/json";
import type { CellRun, KernelState } from "~~/shared/types/notebook";

export interface NotebookView {
  attach: (page: FramedPage | undefined) => void;
  failure: Ref<string | undefined>;
  interrupt: () => Promise<void>;
  isRunning: ComputedRef<boolean>;
  kernel: Ref<KernelState>;
  note: Maybe<string>;
  restart: () => Promise<void>;
  runAll: () => Promise<void>;
}

interface CellState {
  count?: number;
  html?: string;
  run: CellRun;
}

const KERNEL = z.object({
  note: z.string().optional(),
  state: z.enum(["busy", "dead", "idle", "missing", "off", "starting"]),
  type: z.literal("kernel"),
});
const CELL = z.object({
  cell: z.string(),
  count: z.number().optional(),
  html: z.string().optional(),
  run: z.enum(["cancelled", "done", "failed", "queued", "running"]),
  type: z.literal("cell"),
});

const isLive = (run: CellRun): boolean => run === "queued" || run === "running";

export const useNotebook = (slug: MaybeRefOrGetter<string | undefined>): NotebookView => {
  const kernel = ref<KernelState>("off");
  const note = ref<string>();
  const cells = shallowRef(new Map<string, CellState>());
  let page: FramedPage | undefined;
  let source: EventSource | undefined;
  let unbind: (() => void) | undefined;

  const isRunning = computed(() => [...cells.value.values()].some((one) => isLive(one.run)));

  const paint = (key: string, state: CellState): void => {
    page?.tell({ type: "cell", count: state.count, html: state.html, key, run: state.run });
  };

  const failure = ref<string>();
  const { run: runCells } = useAction(api.notebook.run);
  const { run: interrupt } = useAction(api.notebook.interrupt);
  const { run: restart } = useAction(api.notebook.restart);
  // A press the notebook did not answer says so in its bar, and the next press clears it.
  const press = async (ask: (at: string) => Promise<unknown>): Promise<void> => {
    const at = toValue(slug);
    if (!at) return;
    failure.value = undefined;
    await ask(at).catch((error: unknown) => {
      failure.value = withNextStep(failReason(error) ?? "The notebook did not answer", "Run it again in a moment.");
    });
  };

  const run = (cell: string): Promise<void> => press((at) => runCells(at, [cell]));

  const take = (message: MessageEvent<string>): void => {
    const raw = Json.of(message.data);
    const said = KERNEL.safeParse(raw).data;
    if (said) {
      kernel.value = said.state;
      note.value = said.note;
      return;
    }
    const cell = CELL.safeParse(raw).data;
    if (!cell) return;
    const state: CellState = { count: cell.count, html: cell.html, run: cell.run };
    cells.value = new Map(cells.value).set(cell.cell, state);
    paint(cell.cell, state);
  };

  // A reload is the file's own word, so only live cells are drawn back, and a run needs a press the user made.
  const attach = (next: FramedPage | undefined): void => {
    unbind?.();
    page = next;
    const kept = new Map([...cells.value].filter(([, state]) => isLive(state.run)));
    cells.value = kept;
    for (const [key, state] of kept) paint(key, state);
    unbind = page?.on({
      run: ({ cell }) => {
        if (navigator.userActivation.isActive) void run(cell);
      },
    });
  };

  watch(
    () => toValue(slug),
    (at) => {
      source?.close();
      source = undefined;
      cells.value = new Map();
      kernel.value = "off";
      note.value = undefined;
      if (!at) return;
      source = Stream.open(`/api/notebooks/${encodeURIComponent(at)}/stream`);
      source.addEventListener("kernel", take);
      source.addEventListener("cell", take);
    },
    { immediate: true },
  );

  onScopeDispose(() => {
    source?.close();
    unbind?.();
  });

  return {
    attach,
    failure,
    interrupt: () => press(interrupt),
    isRunning,
    kernel,
    note,
    restart: () => press(restart),
    runAll: () => press((at) => runCells(at)),
  };
};
