import type { ComputedRef, Ref } from "vue";
import type { CastPlaces, ChartPlaces, DraftDomain, FlowStep, FoldersPlaces, Room, Seat } from "~/utils/project";

export interface StageCastOptions {
  drawn: Ref<DraftDomain[]>;
  hung: Ref<Set<string>>;
  room: () => Room;
}

export interface StageCast {
  chart: ComputedRef<ChartPlaces>;
  folders: ComputedRef<FoldersPlaces>;
  lane: ComputedRef<number>;
  mark: ComputedRef<Seat & { corner: number }>;
  places: ComputedRef<CastPlaces>;
  running: ComputedRef<CastPlaces>;
  scale: ComputedRef<number>;
  voices: ComputedRef<CastPlaces>;
}

const COVERS_PX = 16;
const SAID = { px: 28, width: 628 };
const LOOSE = 1.12;

const linesIn = (text: string, { px, width }: { px: number; width: number }): number => {
  const wide = Pen.width(text, px);
  return wide <= width ? 1 : Math.ceil((wide * LOOSE) / Math.max(1, width));
};
const linesOf = (note: string, width: number): number => linesIn(note, { px: COVERS_PX, width });

export const useStageCast = ({ drawn, hung, room }: StageCastOptions): StageCast => {
  const { creation, editor, flow, rules, voices: voice } = $project();

  const count = computed(() => drawn.value.length);
  const indexOf = (id?: string): number => drawn.value.findIndex((one) => one.id === id);

  const said = computed(() => linesIn(ChartSaid.drawn(editor.draft.way?.why), SAID));
  const chart = computed(() =>
    StagePlaces.chartOf({ isBare: !hung.value.size, leads: drawn.value, linesOf, room: room(), said: said.value }),
  );
  const folders = computed(() => StagePlaces.foldersOf(room(), editor.scanned.length));
  const voices = computed(() => StagePlaces.voicesOf(room(), { count: count.value }));
  const running = computed(() =>
    StagePlaces.runningOf(room(), { count: count.value, isLed: creation.place !== "away", isOpen: !!voice.open }),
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

  const places = computed(() => PLACES[flow.step ?? "folders"]());

  return {
    chart,
    folders,
    lane: computed(() => (flow.step === "voices" ? opened.value.lane : chart.value.lane)),
    mark: computed(() => StagePlaces.nameOf(room(), count.value).mark),
    places,
    running,
    scale: computed(() => (places.value === chart.value ? chart.value.scale : 1)),
    voices,
  };
};
