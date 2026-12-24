import { FaceIcon, type IconLine } from "~~/shared/utils/project";

export interface IconAsk {
  /** The draft project or domain it is for, or a domain's channel. */
  id: string;
  name: string;
  told: string;
  /** Shows what was drawn. The sketch stands until it has. */
  put: (icon: string) => unknown;
  /** The one before it was not liked. */
  isAgain?: boolean;
  now?: string;
  signal?: AbortSignal;
}

export interface IconDraft extends Omit<IconAsk, "name" | "now" | "put"> {
  /** What is said while it is being drawn. */
  says?: string;
}

const STROKE_MS = 1200;

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** The icons Chief of Staff is drawing, each seen line by line until it is done. */
export const $projectIcon = defineStore(() => {
  const np = $newProject();
  const chart = $projectChart();
  const asked = ref<string[]>([]);
  const sketches = ref<Record<string, string>>({});
  const saying = ref<string>();

  const lay = (id: string, sketch?: string): void => {
    const { [id]: _, ...others } = sketches.value;
    sketches.value = sketch ? { ...others, [id]: sketch } : others;
  };

  const drawn = async ({ id, put, signal, ...body }: IconAsk & { signal: AbortSignal }): Promise<void> => {
    const stream = await $fetch<ReadableStream<Uint8Array>, string>("/api/icons/draw", {
      body,
      method: "POST",
      responseType: "stream",
      signal,
    });
    let icon = "";
    let last = performance.now();
    const onLine = (line: IconLine): void => {
      if (line.kind === "failed") return failWith(line.failure);
      icon = line.icon;
      if (line.kind === "drawn") return;
      last = performance.now();
      lay(id, icon);
    };
    await jsonLines(stream, { onLine, shape: FaceIcon.Line, signal });
    await wait(last + STROKE_MS - performance.now());
    signal.throwIfAborted();
    await put(icon);
  };

  const draw = async ({ signal = new AbortController().signal, ...ask }: IconAsk): Promise<void> => {
    asked.value = [...asked.value, ask.id];
    await drawn({ ...ask, signal }).finally(() => {
      asked.value = asked.value.filter((one) => one !== ask.id);
      lay(ask.id);
    });
  };

  const setDraft = (id: string, icon: string): void => {
    if (id === ProjectDrafts.PROJECT) np.setFace({ icon });
    else if (chart.find(id)) chart.setIcon(id, icon);
  };

  /** Draws the icon of the project that is being set up, or of a domain on its chart. */
  const drawDraft = ({ says, ...draft }: IconDraft): Promise<void> => {
    const { icon, name } = chart.find(draft.id)?.domain ?? np.draft;
    saying.value = says;
    return draw({ ...draft, name, put: (made) => setDraft(draft.id, made), ...(icon ? { now: icon } : {}) });
  };

  const isBusy = computed(() => !!asked.value.length);
  const isDrawing = (id: string): boolean => asked.value.includes(id);
  /** The lines drawn so far. */
  const sketchOf = (id: string): string | undefined => sketches.value[id];

  return { draw, drawDraft, isBusy, isDrawing, saying, setDraft, sketchOf };
});
