import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join } from "node:path";
import z from "zod";
import type { ReviewAction } from "../../../../shared/types/review.ts";
import { EMPTY_BOOK, ReviewBook, type Book, type Port } from "./book.ts";

const Hunk = z.object({ newStart: z.number(), newLines: z.number(), lines: z.array(z.string()) });
const LineNumbers = z.array(z.number().int().positive());

const Action = z.union([
  z.object({ do: z.enum(["undo", "redo"]) }),
  z.object({ do: z.enum(["approve", "reject"]), paths: z.array(z.string()).min(1) }),
  z.object({ do: z.enum(["accept-lines", "reject-lines"]), path: z.string(), old: LineNumbers, new: LineNumbers }),
]);

export const ReviewStep = z.discriminatedUnion("event", [
  z.object({ event: z.literal("baseline"), path: z.string() }),
  z.object({ event: z.literal("touched"), path: z.string() }),
  z.object({ event: z.literal("patch"), files: z.array(z.object({ path: z.string(), hunks: z.array(Hunk) })) }),
  z.object({ event: z.literal("turn") }),
  z.object({ event: z.literal("recheck") }),
  z.object({ event: z.literal("act"), action: z.unknown() }),
]);
export type ReviewStep = z.infer<typeof ReviewStep>;

export interface ReviewAsk {
  session: string;
  cwd: string;
  step: ReviewStep;
}

export interface ReviewReply {
  consumed: boolean;
  tells: string[];
  toasts: string[];
}

interface Said {
  tells: string[];
  toasts: string[];
}

const books = new Map<string, Book>();
const queues = new Map<string, Promise<unknown>>();

const portOf = (session: string, said: Said): Port => ({
  book: {
    get: () => books.get(session) ?? EMPTY_BOOK,
    update: (change) => books.set(session, change(books.get(session) ?? EMPTY_BOOK)),
  },
  read: (path) => readFile(path, "utf8"),
  write: async (path, text) => {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, text);
  },
  exists: async (path) => existsSync(path),
  remove: (path) => rm(path, { force: true }),
  tell: (text) => void said.tells.push(text),
  toast: (text) => void said.toasts.push(text),
});

const after = async <T>(previous: Promise<unknown> | undefined, work: () => Promise<T>): Promise<T> => {
  await previous;
  return work();
};

// Two edits of one session would each save a book the other has not seen, so a session's steps run one at a time.
const inTurn = <T>(session: string, work: () => Promise<T>): Promise<T> => {
  const run = after(queues.get(session), work);
  queues.set(
    session,
    run.catch(() => undefined),
  );
  return run;
};

const commonDir = (paths: readonly string[]): string => {
  const [first = "", ...rest] = paths.map((path) => path.slice(0, path.lastIndexOf("/")));
  let common = first;
  for (const dir of rest)
    while (common && dir !== common && !dir.startsWith(`${common}/`)) common = common.slice(0, common.lastIndexOf("/"));
  return common;
};

// Several paths read as a count and the folder they share, so the undo tooltip stays one short line.
const filesOf = (paths: readonly string[], shown: (path: string) => string): string => {
  const [only] = paths;
  if (paths.length === 1 && only) return shown(only);
  const where = shown(`${commonDir(paths)}/`);
  return `${paths.length} files${where ? ` in ${where}` : ""}`;
};

const zeroBased = (numbers: readonly number[]): number[] => numbers.map((line) => line - 1);

export interface ReviewActOptions {
  port: Port;
  action: ReviewAction;
  shown: (path: string) => string;
}

const act = ({ port, action, shown }: ReviewActOptions): Promise<void> => {
  if ("paths" in action) {
    const { paths } = action;
    const isApprove = action.do === "approve";
    const label = `${isApprove ? "approving" : "rejecting"} ${filesOf(paths, shown)}`;
    return ReviewBook.record({
      port,
      label,
      paths,
      decide: () => (isApprove ? ReviewBook.approve(port, paths) : ReviewBook.reject(port, { paths, shown })),
    });
  }
  if ("path" in action) {
    const { path } = action;
    const [old, picked] = [zeroBased(action.old), zeroBased(action.new)];
    const isAccept = action.do === "accept-lines";
    const which = picked.length > 0 ? ReviewBook.spanOf(picked) : `the removed original ${ReviewBook.spanOf(old)}`;
    const label = `${isAccept ? "accepting" : "rejecting"} ${which} of ${shown(path)}`;
    return ReviewBook.record({
      port,
      label,
      paths: [path],
      decide: () => ReviewBook.lines(port, { path, old, new: picked, isAccept, shown: shown(path) }),
    });
  }
  return ReviewBook.travel(port, { way: action.do, shown });
};

const run = async (port: Port, { cwd, step }: Omit<ReviewAsk, "session">): Promise<boolean> => {
  const absolute = (path: string): string => (isAbsolute(path) ? path : join(cwd, path));
  const shown = (path: string): string => (path.startsWith(`${cwd}/`) ? path.slice(cwd.length + 1) : path);
  if (step.event === "baseline") await ReviewBook.baseline(port, absolute(step.path));
  if (step.event === "touched") await ReviewBook.touched(port, absolute(step.path));
  if (step.event === "turn") await ReviewBook.beginTurn(port);
  if (step.event === "recheck") await ReviewBook.recheck(port);
  if (step.event === "patch")
    for (const { path, hunks } of step.files) {
      await ReviewBook.baselineFromPatch({ port, path: absolute(path), hunks });
      await ReviewBook.touched(port, absolute(path));
    }
  if (step.event !== "act") return true;
  const action = Action.safeParse(step.action);
  if (!action.success) return false;
  await act({ port, action: action.data, shown }).catch(() =>
    port.toast(`The sidecar review could not ${action.data.do} that`),
  );
  return true;
};

const step = ({ session, ...ask }: ReviewAsk): Promise<ReviewReply> =>
  inTurn(session, async () => {
    const said: Said = { tells: [], toasts: [] };
    const port = portOf(session, said);
    await ReviewBook.follow(port, session);
    const consumed = await run(port, ask);
    return { consumed, ...said };
  });

export const ReviewKeep = { step };
