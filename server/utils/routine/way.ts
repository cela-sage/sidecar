import { Refusal } from "../../../lib/refusal.ts";
import type { Happening, RoutineStart, RoutineTimes } from "../../../shared/types/routine.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { andList, does } from "../../../shared/utils/text.ts";
import { When } from "../../../shared/utils/when.ts";
import { Projects } from "../project/index.ts";
import { RepoLooks } from "../repo.ts";
import { TaskFiles } from "../workstream/file.ts";
import { RoutineClock } from "./clock.ts";

/** How far a routine has looked, with the line that says why it starts where something came since. */
export interface RoutineLooked {
  mark: string;
  line?: string;
}

interface Way {
  from: (of: string) => string | Promise<string>;
  look: (of: string, mark: string) => RoutineLooked | undefined | Promise<RoutineLooked | undefined>;
}

const LATE_MS = 10 * 60_000;
const PASSED = "passed";

const dueOf = (times: RoutineTimes, mark: string): number | undefined => {
  const last = RoutineClock.last(times);
  return last && last > Number(mark) ? last : undefined;
};

const timeLooked = (times: RoutineTimes, mark: string): RoutineLooked | undefined => {
  const last = dueOf(times, mark);
  if (!last) return undefined;
  const isLate = Date.now() - last > LATE_MS;
  const line = isLate ? `it was due on ${When.full(last)}, when nothing could run` : `it is ${When.full(last)}`;
  return { mark: String(last), line };
};

const mainOf = async (of: string): Promise<{ state: string; line: string } | undefined> => {
  const { main } = await RepoLooks.view(of);
  if (!main || main.state === "waiting") return undefined;
  const { branch, failed, state, title, url } = main;
  return { line: `${andList(failed) || "a check"} failed on ${branch} of ${of} after “${title}”, ${url}`, state };
};

const failing: Way = {
  from: async (of) => (await mainOf(of))?.state ?? PASSED,
  look: async (of, mark) => {
    const main = await mainOf(of);
    if (!main || main.state === mark) return undefined;
    return main.state === PASSED ? { mark: PASSED } : { line: main.line, mark: main.state };
  },
};

const newestOf = (numbers: number[]): string => String(Math.max(0, ...numbers));

const opened: Way = {
  from: async (of) => newestOf((await RepoLooks.view(of)).pulls.map(({ number }) => number)),
  look: async (of, mark) => {
    const { pulls } = await RepoLooks.view(of);
    const fresh = pulls.filter(({ isOpen, number }) => isOpen && number > Number(mark));
    if (!fresh.length) return undefined;
    const names = fresh.map(({ by, number, title }) => `${of}#${number}, “${title}”${by ? ` by ${by}` : ""}`);
    return { line: `${andList(names)} opened`, mark: newestOf(fresh.map(({ number }) => number)) };
  },
};

const doneIn = (project: string): Map<string, string> =>
  new Map(
    TaskFiles.all().flatMap(({ slug, task, title }): [string, string][] =>
      task.project === project && Workstreams.isTicket(task) && Workstreams.isArchived(task.state)
        ? [[task.id ?? slug, `“${title}” (${slug})`]]
        : [],
    ),
  );

const ticketsDone: Way = {
  from: (of) => {
    if (!Projects.find(of)) throw new Refusal(`there is no project ${of}`, 2);
    return [...doneIn(of).keys()].join(" ");
  },
  look: (of, mark) => {
    const known = new Set(mark.split(" "));
    const done = doneIn(of);
    const fresh = [...done].flatMap(([id, name]) => (known.has(id) ? [] : [name]));
    const now = [...done.keys()].join(" ");
    if (now === mark) return undefined;
    return { mark: now, ...(fresh.length ? { line: `${andList(fresh)} ${does(fresh.length, "is")} done` } : {}) };
  },
};

const WAYS: Record<Happening, Way> = {
  "check.fails": failing,
  "pull.opened": opened,
  "ticket.done": ticketsDone,
};

/** Where a new one starts to look, which refuses what can't be followed before anyone counts on it. */
const from = async (start: RoutineStart): Promise<string> =>
  start.event === "time.comes" ? String(Date.now()) : WAYS[start.event].from(start.of);

const look = async (start: RoutineStart, mark: string): Promise<RoutineLooked | undefined> =>
  start.event === "time.comes" ? timeLooked(start, mark) : WAYS[start.event].look(start.of, mark);

/** One that is due and waits for its agent comes next, before the time after it. */
const next = (start: RoutineStart, mark: string): number | undefined =>
  start.event === "time.comes" ? (dueOf(start, mark) ?? RoutineClock.next(start)) : undefined;

export const RoutineWays = { from, look, next };
