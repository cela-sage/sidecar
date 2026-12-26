import type { Point, Who } from "@cela/design/film";
import type { Ref, ShallowRef } from "vue";
import type { DraftDomain, Seat } from "~/utils/project";
import type { StageCast } from "./cast";
import type { StagePlayer } from "./player";

export interface StageStepsOptions {
  cast: StageCast;
  drawn: Readonly<ShallowRef<DraftDomain[]>>;
  play: StagePlayer["play"];
  scene: () => HTMLElement | undefined;
}

export interface StageSteps {
  /** The words over the reading leave with it. */
  isReadingOver: Ref<boolean>;
  playCreate: () => void;
  playName: () => void;
  playReading: () => void;
}

const CHIEF = "Chief of Staff";
const CREATE = { apart: 0.06, first: 1.08 };
// Everyone has made room by then.
const GLIDE_MS = 460;

/** The ink that runs from one step into the next, with everyone in it. */
export const useStageSteps = ({ cast, drawn, play, scene }: StageStepsOptions): StageSteps => {
  const { creation, editor, flow, proposal } = $project();
  const isReadingOver = ref(false);

  const everyone = (): string[] => [CHIEF, ...drawn.value.map(({ lead }) => lead)];
  const seated = (seats: Seat[]): (Seat & { who: Who })[] =>
    drawn.value.flatMap((one, at) => {
      const seat = seats[at];
      return seat ? [{ ...seat, who: DraftLeads.whoOf(one, drawn.value) }] : [];
    });

  const spotOf = (root: HTMLElement, path: string): Point | undefined => {
    const mark = root.querySelector(`[data-film="folder:${CSS.escape(path)}"]`)?.getBoundingClientRect();
    if (!mark) return undefined;
    const { width, x, y } = root.getBoundingClientRect();
    const fit = width / (root.offsetWidth || 1);
    return [(mark.x + mark.width / 2 - x) / fit, (mark.y + mark.height / 2 - y) / fit];
  };

  const playReading = (): void => {
    const root = scene();
    const folders = editor.scanned.map(({ name, path }) => ({ from: root && spotOf(root, path), name, path }));
    const { chief } = cast.folders.value;
    isReadingOver.value = false;
    const pace = readingPace({
      count: folders.length,
      onEnd: () => void flow.goTo("chart"),
      onLeave: () => (isReadingOver.value = true),
    });
    const statesOf = (): ReturnType<Parameters<typeof ProjectFilms.reading>[1]["statesOf"]> => ({
      isDone: proposal.phase === "ready",
      reads: folders.map(({ path }) => proposal.made?.reads.find((one) => one.path === path)?.state ?? "waiting"),
    });
    play({
      kind: "reading",
      make: (at) => ProjectFilms.reading(at, { chief, folders, pace, scene: scene() ?? at, statesOf }),
      veiled: [CHIEF],
    });
  };

  const playName = (): void => {
    const { chief, leads } = cast.voices.value;
    const faces = [{ ...chief, who: { name: CHIEF, rank: "chief" as const } }, ...seated(leads)];
    play({
      kind: "name",
      make: (root) => ProjectFilms.name(root, { faces, mark: cast.mark.value }),
      veiled: everyone(),
    });
  };

  const playCreate = (): void =>
    play({
      kind: "create",
      make: (root) => {
        const { chief, leads } = cast.running.value;
        const people = seated(leads).map((one, at) => ({ ...one, start: CREATE.first + CREATE.apart * at }));
        return ProjectFilms.create(root, { chief, leads: people, mark: cast.mark.value, scene: scene() ?? root });
      },
      veiled: everyone(),
    });

  /** The Project Lead comes out of Chief of Staff, so it is met before it takes over. */
  const playOwn = (): void => {
    const { chief, own } = cast.running.value;
    if (!own) return;
    const { at: face, size } = own;
    const [x, y] = face;
    creation.place = "coming";
    play({
      kind: "lead",
      make: (root) =>
        ProjectFilms.lead(root, {
          bar: y - size,
          card: [x, y - size / 2],
          chief,
          face,
          scene: scene() ?? root,
          size,
          who: creation.face,
        }),
      onEnd: () => (creation.place = "here"),
      veiled: [creation.face.name],
    });
  };

  watch(
    () => creation.place,
    (now, _, onCleanup) => {
      if (now !== "named") return;
      if (Motion.isReduced()) return void (creation.place = "here");
      const timer = setTimeout(playOwn, GLIDE_MS);
      onCleanup(() => clearTimeout(timer));
    },
  );

  return { isReadingOver, playCreate, playName, playReading };
};
