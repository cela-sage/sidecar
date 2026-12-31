import { isEqual } from "es-toolkit";
import { Refusal } from "../../../lib/refusal.ts";
import type { Routine, RoutineAct, RoutineRun, RoutineStart, RoutineView } from "../../../shared/types/routine.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { RoutineWords } from "../../../shared/utils/routine.ts";
import { mintId } from "../../../shared/utils/text.ts";
import { Moves } from "../conversation/list/move.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { DELIVERY_WHY } from "../conversation/reach/why.ts";
import { TurnBus } from "../conversation/turn/bus.ts";
import { EventSweep } from "../event/sweep.ts";
import { Projects } from "../project/index.ts";
import { WaitHeir } from "../wait/heir.ts";
import { TightLimits } from "../wrap/limit.ts";
import { WrapBook } from "../wrap/book.ts";
import { RoutineStore } from "./store.ts";
import { RoutineWays } from "./way.ts";

export interface RoutineAsked {
  key: string;
  title: string;
  about: string;
  start: RoutineStart;
  project?: string;
}

export type RoutineChange = Partial<Pick<Routine, "about" | "start" | "title">>;

const ID_CHARS = 8;
const RUNS_KEPT = 20;
const SETTLE_MS = 90_000;

/** Whoever took over from an agent that left does its jobs too. */
const doerOf = ({ key }: Routine): string => WaitHeir.of(key) ?? Moves.latest(key);

const viewOf = (routine: Routine): RoutineView => ({
  ...routine,
  key: doerOf(routine),
  ...filled({ next: routine.isPaused ? undefined : RoutineWays.next(routine.start, routine.mark) }),
  when: RoutineWords.whenOf(routine.start),
});

const all = (): RoutineView[] => RoutineStore.all().map(viewOf);

const of = (id: string): RoutineView => {
  const routine = RoutineStore.find(id);
  if (!routine) throw new Refusal(`nothing starts by itself as ${id}, and \`list\` shows what does`, 2);
  return viewOf(routine);
};

const begin = async ({ about, key, project, start, title }: RoutineAsked): Promise<RoutineView> => {
  const held = RoutineStore.all().find((one) => isEqual(one.start, start) && one.title === title);
  if (held) throw new Refusal(`“${title}” starts by itself then already, as ${held.id}`, 2);
  const mark = await RoutineWays.from(start);
  const id = mintId(ID_CHARS);
  const routine = { about, id, key, mark, runs: [], since: Date.now(), start, title, ...filled({ project }) };
  return viewOf(RoutineStore.put(routine));
};

const change = async (id: string, { start, ...given }: RoutineChange): Promise<RoutineView> => {
  of(id);
  const mark = start && (await RoutineWays.from(start));
  RoutineStore.change(id, { ...filled({ mark, start }), ...filled(given) });
  return of(id);
};

const isResting = (key: string): boolean => WrapBook.all().some((one) => Moves.latest(one.key) === key);

const openRunOf = ({ runs }: Routine): RoutineRun | undefined => {
  const last = runs.at(-1);
  return last?.isOver ? undefined : last;
};

const endRun = ({ id, runs }: Routine, end: Partial<RoutineRun>): void => {
  const last = runs.at(-1);
  if (last) RoutineStore.change(id, { runs: runs.with(-1, { ...last, ...end }) });
};

const workingOn = (key: string): Routine | undefined =>
  RoutineStore.all().find((one) => openRunOf(one) && Moves.latest(one.key) === Moves.latest(key));

/** What its agent texts while it works on a job is what came of it, and the last text wins. */
const heard = (key: string, said: string): void => {
  const routine = workingOn(key);
  if (routine) endRun(routine, { said });
};

const closeRuns = (): void => {
  for (const routine of RoutineStore.all()) {
    const run = openRunOf(routine);
    const isWorking = !!TurnBus.snapshot()[Moves.latest(routine.key)]?.doing;
    if (run && !isWorking && Date.now() - run.at > SETTLE_MS) endRun(routine, { isOver: true });
  }
};

// The run is written down before its agent hears of it, since what it texts can be back before the delivery is confirmed.
const hand = async (routine: Routine, line: string): Promise<void> => {
  const { about, id, runs, start, title } = routine;
  const key = doerOf(routine);
  const before = runs.map((run) => ({ ...run, isOver: true }));
  RoutineStore.change(id, { key, runs: [...before, { at: Date.now(), line }].slice(-RUNS_KEPT) });
  const text = RoutineWords.textOf({ about, line, title, when: RoutineWords.whenOf(start) });
  const sent = await deliver({ key, text });
  if (sent.delivered) return;
  RoutineStore.change(id, { runs });
  throw new Refusal(`“${title}” did not start, because ${DELIVERY_WHY[sent.reason]}`);
};

const isGone = ({ project }: Routine): boolean => !!project && !Projects.find(project);

/** The job as it is now, unless the user paused it, removed it or gave it another start since it was read. */
const stillOf = ({ id, mark, start }: Routine): Routine | undefined => {
  const now = RoutineStore.find(id);
  return now && !now.isPaused && now.mark === mark && isEqual(now.start, start) ? now : undefined;
};

const lookAt = async (routine: Routine): Promise<void> => {
  if (isGone(routine)) return RoutineStore.drop(routine.id);
  const looked = await RoutineWays.look(routine.start, routine.mark);
  const still = looked && stillOf(routine);
  if (!still) return;
  const { line, mark } = looked;
  if (!line) return RoutineStore.note(still.id, mark);
  const key = doerOf(still);
  if (isResting(key) || workingOn(key)) return;
  await hand(still, line);
  if (stillOf(still)) RoutineStore.change(still.id, { mark });
};

const lookAtAll = async (): Promise<void> => {
  closeRuns();
  if (TightLimits.out()) return;
  for (const { id } of RoutineStore.all()) {
    const routine = RoutineStore.find(id);
    if (!routine || routine.isPaused) continue;
    await lookAt(routine).catch((error: unknown) => console.error(`[routine] ${id} was not looked at`, error));
  }
};

/** Starts what came due, one job at a time for each agent, and once for all the times nothing could run. */
const sweep = EventSweep.of({
  topics: ["conversation.changed", "projects.changed", "task.changed"],
  run: lookAtAll,
  failure: "[routine] could not look at what starts by itself",
});

const ACTS: Record<RoutineAct, (routine: Routine) => Promise<unknown> | unknown> = {
  pause: ({ id }) => RoutineStore.change(id, { isPaused: true }),
  resume: async ({ id, start }) => {
    const mark = await RoutineWays.from(start);
    return RoutineStore.change(id, { isPaused: false, mark });
  },
  run: (routine) => hand(routine, "the user asked for it now"),
  stop: ({ id }) => RoutineStore.drop(id),
};

const act = async (id: string, how: RoutineAct): Promise<RoutineView> => {
  const routine = of(id);
  await ACTS[how](routine);
  return how === "stop" ? routine : of(id);
};

export const Routines = { act, all, begin, change, heard, of, sweep };
