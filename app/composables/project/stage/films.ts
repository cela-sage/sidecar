import type { Point } from "@cela/design/film";
import type { Ref, ShallowRef } from "vue";
import type { DraftDomain, FlowStep, Room } from "~/utils/project";
import { useStageCast, type StageCast } from "./cast";
import { scrolledIn } from "./list";
import { useStagePlayer, type StageShowing } from "./player";
import { useStageSteps } from "./steps";

export interface StageFilmsOptions {
  room: () => Room;
  scene: () => HTMLElement | undefined;
}

export interface StageFilms {
  cast: StageCast;
  coming: Ref<string | undefined>;
  cues: Ref<Record<string, number>>;
  drawn: Readonly<ShallowRef<DraftDomain[]>>;
  end: (id: number) => void;
  hung: Ref<Set<string>>;
  isReadingOver: Ref<boolean>;
  showing: Readonly<ShallowRef<StageShowing[]>>;
}

const CHIEF = "Chief of Staff";
const POUR = { at: 0.42, gap: 0.05 };
const HANG = { apart: 0.08, at: 0.4, row: 0.16, step: 0.05, time: 0.24 };
const LET_GO_MS = 330;
const GLIDE_MS = 460;
const TRUNK = 14;
const EARLY = 0.04;

const idsOf = (domains: DraftDomain[]): Set<string> => new Set(domains.map(({ id }) => id));
const teamsOf = (domains: DraftDomain[]): Set<string> =>
  new Set(domains.flatMap(({ teams }) => teams.map(({ id }) => id)));

export const useStageFilms = ({ room, scene }: StageFilmsOptions): StageFilms => {
  const { chart, flow, proposal, rules } = $project();
  const drawn = shallowRef(chart.domains);
  const hung = ref(new Set<string>());
  const cues = ref<Record<string, number>>({});
  const coming = ref<string>();
  const cast = useStageCast({ drawn, hung, room });
  const { cut, end, play, showing } = useStagePlayer(scene);
  const { isReadingOver, playCreate, playName, playReading } = useStageSteps({ cast, drawn, play, scene });
  let timer: ReturnType<typeof setTimeout> | undefined;

  const later = (ms: number, run: () => void): void => {
    clearTimeout(timer);
    timer = setTimeout(run, ms);
  };

  const stage = (root: HTMLElement): HTMLElement => scene() ?? root;

  interface Hanging {
    domains: DraftDomain[];
    startOf: (team: { column: number; of: number; row: number }) => number;
    teams: Set<string>;
  }
  const playTeams = ({ domains, startOf, teams: moving }: Hanging): void => {
    const pours = domains.flatMap(({ id, teams }) => {
      const rows = teams.filter((one) => moving.has(one.id)).map((one) => teams.indexOf(one));
      return rows.length ? [{ id, ids: teams.map((one) => one.id), of: teams.length, rows, teams }] : [];
    });
    const timeOf = (row: number): number => HANG.time + HANG.step * row;
    cues.value = Object.fromEntries(
      pours.flatMap(({ ids, of, rows }, column) =>
        rows.map((row) => [ids[row] ?? "", startOf({ column, of, row }) + timeOf(row) - EARLY]),
      ),
    );
    play({
      kind: "teams",
      make: (root) => {
        const { leads, pill, scale, step, teams } = cast.chart.value;
        const columns = pours.flatMap(({ id, of, rows, teams: listed }, column) => {
          const seat = leads[drawn.value.findIndex((one) => one.id === id)];
          if (!seat) return [];
          const [x, y] = seat.at;
          const { height } = StagePlaces.listOf(cast.chart.value, listed);
          const scrolled = scrolledIn(scene(), id);
          const topOf = (row: number): number => row * step - scrolled;
          return [
            {
              from: [x, y + (teams - TRUNK) * scale] as const,
              rows: rows
                .filter((row) => topOf(row) >= 0 && topOf(row) + pill <= Math.ceil(height))
                .map((row) => ({
                  at: [x, y + (teams + topOf(row) + pill / 2) * scale] as const,
                  start: startOf({ column, of, row }),
                  time: timeOf(row),
                })),
            },
          ];
        });
        return ProjectFilms.teams(root, { columns });
      },
      onEnd: () => (cues.value = {}),
    });
  };

  const hang = (ids: Set<string>): void => {
    hung.value = new Set([...hung.value, ...ids]);
    const domains = drawn.value.filter(({ id }) => ids.has(id));
    playTeams({
      domains,
      startOf: ({ column, of, row }) => HANG.at + HANG.apart * column + HANG.row * (of - 1 - row),
      teams: teamsOf(domains),
    });
  };

  const hangRest = (): void => {
    const left = [...idsOf(drawn.value)].filter((id) => !hung.value.has(id));
    if (left.length && flow.step === "chart" && !rules.open && !flow.filming) hang(new Set(left));
  };

  const playDomains = (from?: Point): void => {
    hung.value = new Set();
    play({
      kind: "domains",
      make: (root) => {
        const { bar, chief, drops, leads } = cast.chart.value;
        const people = drawn.value.flatMap((one, at) => {
          const [card, seat] = [drops[at], leads[at]];
          const who = DraftLeads.whoOf(one, drawn.value);
          return card && seat ? [{ card, face: seat.at, start: POUR.at + POUR.gap * at, who }] : [];
        });
        return ProjectFilms.domains(root, {
          bar,
          chief: { ...chief, ...filled({ from }) },
          leads: people,
          scene: stage(root),
          size: leads[0]?.size ?? chief.size,
        });
      },
      onEnd: hangRest,
      veiled: [CHIEF, ...drawn.value.map(({ lead }) => lead)],
    });
  };

  const playLead = (domain: DraftDomain, isLeaving = false): void => {
    const { id, lead } = domain;
    const who = DraftLeads.whoOf(domain, drawn.value);
    const { bar, chief, drops, leads } = cast.chart.value;
    const at = drawn.value.findIndex((one) => one.id === id);
    const [card, seat] = [drops[at], leads[at]];
    if (!card || !seat) return;
    if (!isLeaving) coming.value = id;
    play({
      kind: "lead",
      make: (root) =>
        ProjectFilms.lead(root, {
          bar,
          card,
          chief,
          face: seat.at,
          isLeaving,
          scene: stage(root),
          size: seat.size,
          who,
        }),
      onEnd: () => {
        coming.value = undefined;
        hangRest();
      },
      veiled: [lead],
    });
  };

  const settle = (): void => {
    coming.value = undefined;
    cues.value = {};
    hung.value = idsOf(drawn.value);
  };

  const arrive = (now: FlowStep | undefined, was?: FlowStep): void => {
    clearTimeout(timer);
    drawn.value = chart.domains;
    const isStill = Motion.isReduced();
    if (!isStill && now === "reading") return playReading();
    if (!isStill && now === "chart" && was === "reading" && drawn.value.length) return playDomains();
    cut();
    settle();
    if (isStill) return;
    if (now === "name" && was === "voices") playName();
    if (now === "running" && was === "name") playCreate();
  };

  const follow = (now: DraftDomain[]): void => {
    const was = drawn.value;
    drawn.value = now;
    const known = idsOf(was);
    const [first, ...more] = now.filter(({ id }) => !known.has(id));
    if (first && more.length) return settle();
    hung.value = new Set([...hung.value].filter((id) => idsOf(now).has(id)));
    if (first) return playLead(first);
    const [before, after] = [teamsOf(was), teamsOf(now)];
    const joined = new Set([...after].filter((id) => !before.has(id)));
    if (joined.size) return playTeams({ domains: now, startOf: () => 0, teams: joined });
    hangRest();
  };

  const turn = (): void => {
    const seat = cast.places.value.chief.at;
    const [x, y] = seat;
    const duration = Motion.duration("slow");
    const leaving = [...(scene()?.querySelectorAll<HTMLElement>(":scope > .lead") ?? [])].map((lead) =>
      lead.animate([{}, { opacity: 0, scale: 0.4, translate: `${x}px ${y}px` }], {
        duration,
        easing: Motion.ease("in-out"),
        fill: "forwards",
      }),
    );
    later(duration, () => {
      for (const one of leaving) one.cancel();
      drawn.value = chart.domains;
      playDomains(seat);
    });
  };

  const change = (now: DraftDomain[]): void => {
    const was = drawn.value;
    const isSame = [...idsOf(was), ...teamsOf(was)].join() === [...idsOf(now), ...teamsOf(now)].join();
    if (isSame || flow.step !== "chart" || flow.filming === "reading") {
      drawn.value = now;
      return;
    }
    clearTimeout(timer);
    cut();
    coming.value = undefined;
    if (Motion.isReduced() || rules.open) {
      drawn.value = now;
      return settle();
    }
    const known = idsOf(now);
    if (was.length && !was.some(({ id }) => known.has(id))) return turn();
    const [left, ...more] = was.filter(({ id }) => !known.has(id));
    if (!left || more.length) return follow(now);
    hung.value = new Set([...hung.value].filter((id) => id !== left.id));
    playLead(left, true);
    later(LET_GO_MS, () => follow(chart.domains));
  };

  watch(() => flow.step, arrive);
  watch(() => chart.domains, change);
  watch(
    () => rules.open,
    (open) => {
      if (flow.step !== "chart") return;
      if (open) {
        clearTimeout(timer);
        cut();
        coming.value = undefined;
      } else later(GLIDE_MS, hangRest);
    },
  );
  const onPhase = (phase: string, was?: string): void => {
    if (flow.step !== "reading") return;
    if (phase === "failed") cut();
    else if (Motion.isReduced() && phase === "ready") void flow.goTo("chart");
    else if (was === "failed" && !Motion.isReduced()) playReading();
  };
  watch(() => proposal.phase, onPhase, { immediate: true });
  arrive(flow.step);
  onScopeDispose(() => clearTimeout(timer));

  return { cast, coming, cues, drawn, end, hung, isReadingOver, showing };
};
