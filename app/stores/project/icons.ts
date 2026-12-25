import { delay } from "es-toolkit";
import type { IconAsked } from "~~/shared/api/icon";
import { FaceIcon, type IconLine } from "~~/shared/utils/project";
import { $chart } from "./chart.ts";
import { $editor } from "./editor.ts";

export interface IconAsk extends IconAsked {
  /** The draft project or domain it is for, or a domain's channel. */
  id: string;
  /** Shows what was drawn. The sketch stands until it has. */
  put: (icon: string) => unknown;
  signal?: AbortSignal;
}

export interface IconDraft extends Omit<IconAsk, "name" | "now" | "put"> {
  /** What is said while it is being drawn. */
  says?: string;
}

const STROKE_MS = 1200;

/** The icons Chief of Staff is drawing, each seen line by line until it is done. */
export const $icons = defineStore(() => {
  const editor = $editor();
  const chart = $chart();
  const asked = ref<string[]>([]);
  const sketches = ref<Record<string, string>>({});
  const saying = ref<string>();

  const { run: drawIcon } = useAction(api.icon.draw);

  const lay = (id: string, sketch?: string): void => {
    const { [id]: _, ...others } = sketches.value;
    sketches.value = sketch ? { ...others, [id]: sketch } : others;
  };

  const drawn = async ({ id, put, signal, ...asking }: IconAsk & { signal: AbortSignal }): Promise<void> => {
    const stream = await drawIcon({ asked: asking, signal });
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
    await delay(last + STROKE_MS - performance.now());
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
    if (id === ProjectDrafts.PROJECT) editor.setFace({ icon });
    else if (chart.find(id)) chart.setIcon(id, icon);
  };

  /** Draws the icon of the project that is being set up, or of a domain on its chart. */
  const drawDraft = ({ says, ...draft }: IconDraft): Promise<void> => {
    const { icon, name } = chart.find(draft.id)?.domain ?? editor.draft;
    saying.value = says;
    return draw({ ...draft, name, put: (made) => setDraft(draft.id, made), ...filled({ now: icon }) });
  };

  const isBusy = computed(() => !!asked.value.length);
  const isDrawing = (id: string): boolean => asked.value.includes(id);
  /** The lines drawn so far. */
  const sketchOf = (id: string): string | undefined => sketches.value[id];

  return { draw, drawDraft, isBusy, isDrawing, saying, setDraft, sketchOf };
});
