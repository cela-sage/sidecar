import type { ComputedRef, ShallowRef } from "vue";
import type { Box, ChartPlaces, DraftDomain, Size } from "~/utils/project";
import { useChartMotion, type ChartMotion } from "./motion";

export interface ChartUndo {
  isRow: boolean;
  label: string;
  x: number;
  y: number;
}

export type ChartStep = "domains" | "teams";

export interface PickedPiece {
  chip: Box;
  from: Box;
  id: string;
  label: string;
  to: Box;
}

export interface ProjectChartOptions {
  scene: () => HTMLElement | undefined;
  size: () => Size;
  step: () => ChartStep;
}

export interface ProjectChart extends ChartMotion {
  /** The piece whose rule is open, on the strip and where it rests. */
  picked: ComputedRef<PickedPiece | undefined>;
  places: ComputedRef<ChartPlaces>;
  rest: ComputedRef<ChartPlaces>;
  shown: ComputedRef<DraftDomain[]>;
  strip: ComputedRef<ChartPlaces | undefined>;
  title: ComputedRef<string>;
  /** Undo waits on the line where a domain had hung, and under the rows that a team was in. */
  undo: ComputedRef<ChartUndo | undefined>;
}

const unnamed = (id: string): DraftDomain => ({ folders: [], id, lead: "", name: "", note: "", rule: "", teams: [] });

// The headline holds still while teams come and go under it, and a card open for its name is drawn before its domain is.
export const useProjectChart = ({ scene, size, step }: ProjectChartOptions): ProjectChart => {
  const chart = $projectChart();
  const rules = $projectRule();
  const np = $newProject();
  const top: ShallowRef<number | undefined> = shallowRef();
  const isDomains = computed(() => step() === "domains");

  watch(
    () => [isDomains.value, size().width, size().height] as const,
    ([isFirst]) => (top.value = isFirst ? undefined : Chart.teamsTop({ domains: chart.domains, size: size() })),
    { flush: "sync", immediate: true },
  );

  const placesOf = (domains: DraftDomain[]): ChartPlaces =>
    isDomains.value
      ? Chart.domainPlaces({ domains, size: size() })
      : Chart.teamPlaces({ domains, size: size(), ...(top.value ? { top: top.value } : {}) });

  const motion = useChartMotion({ placesOf, scene, step });

  const shown = computed((): DraftDomain[] => {
    const { naming } = chart;
    const drawn = motion.drawn.value;
    const isNew = !!naming && !naming.domainId && !naming.isRename && !drawn.some((one) => one.id === naming.id);
    return isNew ? [...drawn, unnamed(naming.id)] : drawn;
  });

  const rest = computed(() => placesOf(shown.value));
  const strip = computed(() => {
    const { open } = rules;
    if (!open?.domainId) return undefined;
    const { domainId, teamId } = open;
    return Chart.stripPlaces({
      density: rest.value.density,
      domains: shown.value,
      hasPlus: isDomains.value,
      open: { domainId, ...(teamId ? { teamId } : {}) },
      size: size(),
      widthOf: (name) => Pen.width(name, 14),
    });
  });

  const picked = computed((): PickedPiece | undefined => {
    const { open } = rules;
    if (!open || !strip.value) return undefined;
    const kind = open.teamId ? "teams" : "domains";
    const [chip, from] = [strip.value[kind][open.id], rest.value[kind][open.id]];
    const found = chart.find(open.id);
    if (!chip || !from || !found) return undefined;
    const label = `The rules of ${(found.team ?? found.domain).name}`;
    return { chip, from, id: open.id, label, to: Chart.editorPlace(size(), chip) };
  });

  const places = computed((): ChartPlaces => {
    const at = strip.value ?? rest.value;
    const chip = picked.value?.chip;
    if (!chip) return at;
    return { ...at, lines: [...at.lines, { h: 16, key: "stub", w: 1, x: chip.x + chip.w / 2, y: chip.y + chip.h }] };
  });

  const title = computed(() => {
    const domains = shown.value.filter((one) => one.name);
    if (isDomains.value)
      return domains.length === 1
        ? "One domain, with one lead."
        : `${countWord(domains.length)} domains, one lead each.`;
    const { length } = domains.flatMap((one) => one.teams);
    if (!length) return "No teams.";
    return length === 1 ? "One team." : `${countWord(length)} teams.`;
  });

  const undo = computed(() => {
    const spot = np.undoSpot;
    if (!spot || strip.value || chart.naming || !!spot.domainId === isDomains.value) return undefined;
    const { bar, seams, teams } = rest.value;
    if (!spot.domainId) {
      const seam = seams[Math.min(spot.at, seams.length - 1)];
      return seam && { isRow: false, label: spot.label, x: seam.x, y: bar };
    }
    const last = teams[Chart.addKey(spot.domainId)];
    return last && { isRow: true, label: spot.label, x: last.x, y: last.y + last.h + 2 };
  });

  return { ...motion, picked, places, rest, shown, strip, title, undo };
};
