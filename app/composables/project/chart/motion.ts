import type { Film } from "@cela/design/film";
import type { ShallowRef } from "vue";
import type { ChartPlaces, DraftDomain } from "~/utils/project";

type Step = "domains" | "teams";

export interface ChartMotionOptions {
  placesOf: (domains: DraftDomain[]) => ChartPlaces;
  scene: () => HTMLElement | undefined;
  step: () => Step;
}

interface Showing {
  id: number;
  make: (root: HTMLElement) => Film;
}

export interface ChartMotion {
  /** Whose lead is still on the way down, by domain. */
  coming: Readonly<ShallowRef<Set<string>>>;
  /** When each piece arrives, in seconds from the step's start. A piece that is not named here is simply there. */
  cues: Readonly<ShallowRef<Record<string, number>>>;
  /** The domains as the chart draws them: one that leaves stays until its lead's ink has run back up. */
  drawn: Readonly<ShallowRef<DraftDomain[]>>;
  end: () => void;
  film: Readonly<ShallowRef<Showing | undefined>>;
}

const POUR = { at: 0.42, gap: 0.05, open: 0.34, run: 0.9 };
const RUN = { at: 0.5, gap: 0.07, land: -0.03, row: 0.055, time: 0.24 };
const MOVE_MS = 640;
const LET_GO_MS = 330;

const idsOf = (domains: DraftDomain[]): Set<string> =>
  new Set(domains.flatMap((one) => [one.id, ...one.teams.map(({ id }) => id)]));

const domainCues = (domains: DraftDomain[]): Record<string, number> => ({
  chart: 0.95,
  plus: POUR.at + POUR.gap * (domains.length - 1) + POUR.run,
  title: POUR.at,
  ...Object.fromEntries(domains.map(({ id }, at) => [id, POUR.at + POUR.gap * at + POUR.open])),
});

const teamCues = (domains: DraftDomain[]): Record<string, number> => ({
  title: 0.2,
  ...Object.fromEntries(
    domains.flatMap(({ id, teams }, at) =>
      [...teams.map((one) => one.id), Chart.addKey(id)].map((key, row) => [
        key,
        RUN.at + RUN.gap * at + RUN.time + RUN.row * row + RUN.land,
      ]),
    ),
  ),
});

/** Plays the ink behind every change to the chart: who joins comes down the line, who leaves runs back up it. */
export const useChartMotion = ({ placesOf, scene, step }: ChartMotionOptions): ChartMotion => {
  const chart = $projectChart();
  const flow = $projectFlow();
  const rules = $projectRule();
  const drawn = shallowRef(chart.domains);
  const coming = shallowRef(new Set<string>());
  const cues = shallowRef<Record<string, number>>({});
  const film = shallowRef<Showing>();
  let count = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const end = (): void => {
    for (const face of scene()?.querySelectorAll<HTMLElement>("[data-film]") ?? []) face.style.visibility = "";
    film.value = undefined;
    coming.value = new Set();
  };

  const play = (make: Showing["make"]): void => {
    count += 1;
    film.value = { id: count, make };
  };

  const later = (run: () => void, wait: number): void => {
    clearTimeout(timer);
    timer = setTimeout(run, wait);
  };

  const playDomains = (): void =>
    play((root) => {
      const places = placesOf(drawn.value);
      const { bar, chief, domains } = places;
      const leads = drawn.value.flatMap(({ id, lead }, at) => {
        const box = domains[id];
        if (!box) return [];
        const { at: face } = Chart.faceIn(box, places);
        const start = POUR.at + POUR.gap * at;
        return [{ card: [box.x + box.w / 2, box.y] as const, face, start, who: { name: lead, rank: "lead" as const } }];
      });
      const { size } = Chart.faceIn(chief, places);
      return ProjectFilms.domains(root, { bar, chief: Chart.middleOf(chief), leads, scene: scene() ?? root, size });
    });

  const playLead = ({ id, lead }: DraftDomain, isLeaving: boolean): void =>
    play((root) => {
      const places = placesOf(drawn.value);
      const { bar, chief, domains } = places;
      const box = domains[id] ?? chief;
      const { at: face, size } = Chart.faceIn(box, places);
      return ProjectFilms.lead(root, {
        bar,
        card: [box.x + box.w / 2, box.y],
        chief: Chart.middleOf(chief),
        face,
        isLeaving,
        scene: scene() ?? root,
        size,
        who: { name: lead, rank: "lead" },
      });
    });

  interface TeamInk {
    domains: DraftDomain[];
    ids: Set<string>;
    isLeaving?: boolean;
    startOf: (column: number) => number;
  }
  const playTeams = ({ domains, ids, isLeaving = false, startOf }: TeamInk): void => {
    const places = placesOf(domains);
    const { mark, rail } = Chart.rowsIn(places.density);
    const columns = domains.flatMap(({ id, teams }, at) => {
      const card = places.domains[id];
      if (!card) return [];
      const rows = teams.flatMap((team, row) => {
        const box = places.teams[team.id];
        if (!box || !ids.has(team.id)) return [];
        const spot = [box.x + mark, box.y + box.h / 2] as const;
        return [{ at: spot, isLeaving, start: startOf(at), time: RUN.time + RUN.row * row }];
      });
      return [{ from: [card.x + rail, card.y + card.h] as const, rows }];
    });
    play((root) => ProjectFilms.teams(root, { columns }));
  };

  const arrive = (): void => {
    const isStill = flow.isStill || Motion.isReduced();
    const isDomains = step() === "domains";
    if (isStill) {
      cues.value = {};
      return end();
    }
    cues.value = isDomains ? domainCues(drawn.value) : teamCues(drawn.value);
    if (isDomains) return playDomains();
    playTeams({ domains: drawn.value, ids: idsOf(drawn.value), startOf: (at) => RUN.at + RUN.gap * at });
  };

  const joined = (was: DraftDomain[], now: DraftDomain[]): void => {
    const known = idsOf(was);
    const fresh = now.filter((one) => !known.has(one.id));
    const [first, ...more] = fresh;
    if (step() === "domains") {
      if (!first || more.length) return;
      coming.value = new Set([first.id]);
      return later(() => playLead(first, false), MOVE_MS);
    }
    const teams = new Set([...idsOf(now)].filter((id) => !known.has(id)));
    if (teams.size) return playTeams({ domains: now, ids: teams, startOf: () => 0 });
    const left = new Set([...known].filter((id) => !idsOf(now).has(id)));
    if (left.size) playTeams({ domains: was, ids: left, isLeaving: true, startOf: () => 0 });
  };

  const follow = (now: DraftDomain[]): void => {
    const was = drawn.value;
    drawn.value = now;
    if (!Motion.isReduced() && !rules.open) joined(was, now);
  };

  // The chart changes size at five cards and has no plus at eight, so the ink is let to land before either.
  const waitFor = (count: number): number => (count === 6 || count === Chart.MOST ? MOVE_MS : LET_GO_MS);

  watch(
    () => chart.domains,
    (now) => {
      const was = drawn.value;
      const isSame = was.length === now.length && [...idsOf(was)].join() === [...idsOf(now)].join();
      if (isSame) {
        drawn.value = now;
        return;
      }
      clearTimeout(timer);
      end();
      const known = idsOf(now);
      const [left, ...more] = was.filter((one) => !known.has(one.id));
      const isInked = step() === "domains" && !Motion.isReduced() && !rules.open;
      if (!left || more.length || !isInked) return follow(now);
      playLead(left, true);
      later(() => follow(chart.domains), waitFor(was.length));
    },
  );
  watch(step, arrive);
  arrive();
  onScopeDispose(() => clearTimeout(timer));

  return { coming, cues, drawn, end, film };
};
