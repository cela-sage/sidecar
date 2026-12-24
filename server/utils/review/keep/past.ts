import { basename } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { ReviewPastKind } from "../../../../shared/types/review.ts";
import { Recommit, type HeadChange, type TextChange } from "../../git/change/recommit.ts";
import { apply } from "./apply.ts";
import { Books, type BookStep, type Tracked } from "./book.ts";
import { Refused } from "./refused.ts";

type Files = Record<string, Tracked>;
export type Way = "back" | "forward";

export interface Decision {
  session: string;
  kind: ReviewPastKind;
  what: string;
  paths: string[];
  /** What the book holds for those paths afterwards. */
  after: Files;
  rewrites: TextChange[];
  due: HeadChange[];
}

const HISTORY = 50;

const only = (files: Files, paths: readonly string[]): Files =>
  Object.fromEntries(Object.entries(files).filter(([path]) => paths.includes(path)));

const without = (files: Files, paths: readonly string[]): Files =>
  Object.fromEntries(Object.entries(files).filter(([path]) => !paths.includes(path)));

/** Does what was decided and keeps both sides of it, so ⌘Z can take it back. */
const settle = async ({ session, kind, what, paths, after, rewrites, due }: Decision): Promise<void> => {
  await apply({ session, kind, rewrites, due });
  const { back, files, turn } = Books.of(session);
  const disk = rewrites.map(({ path, was, now }) => ({
    path,
    was: Books.sideOf(session, was),
    now: Books.sideOf(session, now),
  }));
  const committed = due.map(({ path }) => path);
  const step: BookStep = { kind, what, turn, paths, before: only(files, paths), after, disk, committed };
  Books.change(session, {
    files: { ...without(files, paths), ...after },
    back: [...back, step].slice(-HISTORY),
    forward: [],
  });
};

// The kind a step has when it is walked the other way.
const reversed = ({ kind }: BookStep): ReviewPastKind => (kind === "undo" ? "put-back" : "undo");

const rewritesOf = (session: string, { step, way }: { step: BookStep; way: Way }): TextChange[] =>
  step.disk.map(({ path, was, now }) => {
    const from = Books.contentOf(session, way === "back" ? now : was);
    const to = Books.contentOf(session, way === "back" ? was : now);
    if (!from || !to) throw new Refused("nothing-left", { paths: [path] });
    return { path, was: from, now: to };
  });

const dueOf = (step: BookStep, rewrites: readonly TextChange[]): Promise<HeadChange[]> =>
  Recommit.due(rewrites.filter(({ path }) => step.committed.includes(path)));

const travel = async (session: string, way: Way): Promise<void> => {
  const step = Books.of(session)[way].at(-1);
  if (!step) throw new Refused("nothing-left");
  const [before, after] = way === "back" ? [step.after, step.before] : [step.before, step.after];
  if (!isDeepStrictEqual(only(Books.of(session).files, step.paths), { ...before }))
    throw new Refused("changed-since", { paths: step.paths });
  const rewrites = rewritesOf(session, { step, way });
  const kind = way === "back" ? reversed(step) : step.kind;
  await apply({ session, kind, rewrites, due: await dueOf(step, rewrites) });
  const { back, files, forward } = Books.of(session);
  Books.change(session, {
    files: { ...without(files, step.paths), ...after },
    ...(way === "back"
      ? { back: back.slice(0, -1), forward: [...forward, step] }
      : { back: [...back, step], forward: forward.slice(0, -1) }),
  });
};

const undoneSteps = (session: string): Map<string, BookStep> => {
  const { back, files, turn } = Books.of(session);
  const own = back.filter((step) => step.turn === turn);
  const last = new Map(own.flatMap((step) => step.paths.map((path) => [path, step] as const)));
  return new Map([...last].filter(([path, { kind }]) => kind === "undo" && !files[path]));
};

/** The files an undo left as they were before the agent, until the agent works again. */
const undone = (session: string): string[] => [...undoneSteps(session).keys()];

const putBack = async (session: string, path: string): Promise<void> => {
  const step = undoneSteps(session).get(path);
  if (!step) throw new Refused("nothing-left", { paths: [path] });
  const own = { ...step, disk: step.disk.filter((one) => one.path === path) };
  const rewrites = rewritesOf(session, { step: own, way: "back" });
  await settle({
    session,
    kind: "put-back",
    what: basename(path),
    paths: [path],
    after: only(step.before, [path]),
    rewrites,
    due: await dueOf(step, rewrites),
  });
};

export const Past = { putBack, settle, travel, undone };
