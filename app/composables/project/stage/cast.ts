import type { ComputedRef, Ref } from "vue";
import type { CastPlaces, ChartPlaces, DraftDomain, FlowStep, FoldersPlaces, Seat, Size } from "~/utils/project";

export interface StageCastOptions {
  /** The domains as the stage has them, where one that leaves stays until its ink has run back up. */
  drawn: Ref<DraftDomain[]>;
  /** The leads whose teams are out, by domain. */
  hung: Ref<Set<string>>;
  room: () => Size;
}

export interface StageCast {
  chart: ComputedRef<ChartPlaces>;
  folders: ComputedRef<FoldersPlaces>;
  /** How wide the place of one lead is. */
  lane: ComputedRef<number>;
  mark: ComputedRef<Seat & { corner: number }>;
  places: ComputedRef<CastPlaces>;
  running: ComputedRef<CastPlaces>;
  /** The leads side by side, before one of them is open. */
  voices: ComputedRef<CastPlaces>;
}

const COVERS_PX = 16;
// Words do not fill a line to its end.
const LOOSE = 1.12;

const linesOf = (note: string, width: number): number => {
  const wide = Pen.width(note, COVERS_PX);
  return wide <= width ? 1 : Math.ceil((wide * LOOSE) / Math.max(1, width));
};

/** Where everyone stands now, as one answer to the step, the chart and what is open. */
export const useStageCast = ({ drawn, hung, room }: StageCastOptions): StageCast => {
  const { creation, editor, flow, rules, voices: voice } = $project();

  const count = computed(() => drawn.value.length);
  const indexOf = (id?: string): number => drawn.value.findIndex((one) => one.id === id);

  const chart = computed(() =>
    StagePlaces.chartOf({ isBare: !hung.value.size, leads: drawn.value, linesOf, room: room() }),
  );
  const folders = computed(() => StagePlaces.foldersOf(room(), editor.scanned.length));
  const voices = computed(() => StagePlaces.voicesOf(room(), { count: count.value }));
  const running = computed(() =>
    StagePlaces.runningOf(room(), { count: count.value, isLed: creation.place !== "away" }),
  );
  const opened = computed(() => StagePlaces.voicesOf(room(), { count: count.value, open: indexOf(voice.open) }));

  const PLACES: Record<FlowStep, () => CastPlaces> = {
    chart: () => {
      const at = indexOf(rules.open);
      return at < 0 ? chart.value : StagePlaces.rulesOf(room(), { at, count: count.value });
    },
    folders: () => ({ chief: folders.value.chief, leads: [] }),
    name: () => StagePlaces.nameOf(room(), count.value),
    reading: () => ({ chief: StagePlaces.readingOf(room()), leads: [] }),
    running: () => running.value,
    setup: () => ({ chief: StagePlaces.readingOf(room()), leads: [] }),
    voices: () => opened.value,
  };

  return {
    chart,
    folders,
    lane: computed(() => (flow.step === "voices" ? opened.value.lane : chart.value.lane)),
    mark: computed(() => StagePlaces.nameOf(room(), count.value).mark),
    places: computed(() => PLACES[flow.step ?? "folders"]()),
    running,
    voices,
  };
};
