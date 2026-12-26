import { existsSync } from "node:fs";
import { join, sep } from "node:path";
import { uniq } from "es-toolkit";
import z from "zod";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Documents } from "../../db/documents.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { hasJob } from "../conversation/list/jobs.ts";
import { Moves } from "../conversation/list/move.ts";
import { GitPlace } from "../git/place.ts";
import { Seating } from "../team/seating.ts";
import { TaskFiles } from "../workstream/file.ts";
import { listDir } from "../../../lib/file.ts";
import { Git } from "../../../lib/git.ts";

/** `held` while its job runs, `left` once the job is over, and `gone` while only its branch is there. */
const Phase = ["held", "left", "gone"] as const;
export type WorktreePhase = (typeof Phase)[number];

const Tree = z.object({
  path: z.string(),
  base: z.string(),
  phase: z.enum(Phase),
  /** The conversations that work in it, and the name of the last one that did. */
  keys: z.array(z.string()),
  by: z.string(),
  project: z.string().optional(),
  ticket: z.string().optional(),
  branch: z.string().optional(),
  /** Whether the branch was made in this worktree, so it is nobody else's. */
  isOwnBranch: z.boolean(),
  at: z.string(),
});
export type AgentWorktree = z.infer<typeof Tree>;

export interface WorktreeNote {
  key: string;
  root: string;
}

const KIND = "worktree";
const HOME = join(sep, ".claude", "worktrees", sep);
const FRESH_MS = 60_000;
const TOGETHER_S = 2;

const of = (path: string): AgentWorktree | undefined => Documents.get({ kind: KIND, key: path, schema: Tree });

const all = (): AgentWorktree[] => Documents.all(KIND, Tree).map(({ value }) => value);

const put = (tree: AgentWorktree): void => Documents.put({ kind: KIND, key: tree.path, value: tree });

const drop = (path: string): boolean => Documents.drop(KIND, path);

/** The repository that holds the worktree `path` is in, also once the worktree is gone. */
const baseOf = (path: string): string | undefined => (path.includes(HOME) ? path.split(HOME)[0] : undefined);

/** Ties the worktrees beside `path` to their repository again, once both moved with a folder they are in. */
const repair = async (path: string): Promise<void> => {
  const base = baseOf(path);
  if (!base) return;
  const trees = listDir(join(base, HOME)).map((name) => join(base, HOME, name));
  const { isOk, stderr } = await Git.answer({ args: ["-C", base, "worktree", "repair", ...trees] });
  if (!isOk) console.error(`[worktree] could not repair the worktrees of ${base}: ${stderr.trim()}`);
};

const timesOf = async (dir: string, ref: string): Promise<number[]> => {
  const { stdout } = await Git.answer({ args: ["-C", dir, "log", "-g", "--date=unix", "--format=%gd", ref, "--"] });
  return [...stdout.matchAll(/@\{(\d+)\}/g)].map(([, at]) => Number(at));
};

// git logs a new branch and the checkout onto it in the same moment, so one no checkout here goes with was made elsewhere.
const isMadeIn = async (path: string, branch: string): Promise<boolean> => {
  const [checkouts, moves] = await Promise.all([timesOf(path, "HEAD"), timesOf(path, `refs/heads/${branch}`)]);
  const born = moves.at(-1);
  return !!born && checkouts.some((at) => Math.abs(at - born) <= TOGETHER_S);
};

/** The ticket a seat is on, which for a team's is the one its team is building. */
const ticketOf = ({ team, ticket }: Seat): string | undefined => {
  if (ticket || !team) return ticket;
  const isBuilding = ({ task }: TaskFile): boolean =>
    Workstreams.isTicket(task) && task.team === team && task.state === "running";
  return TaskFiles.all().find(isBuilding)?.slug;
};

/** An agent changed a file under `root`, so a worktree there is its own until its job is over. One in the user's terminal is the user's. */
const note = async ({ key, root }: WorktreeNote): Promise<void> => {
  const seat = Seating.of(key);
  if (!seat || seat.probe || !baseOf(root)) return;
  const was = of(root);
  const keys = was?.phase === "held" ? was.keys : [];
  if (was && keys.includes(key) && Date.now() - Date.parse(was.at) < FRESH_MS) return;
  const place = hasJob(key) ? await GitPlace.at(root) : undefined;
  if (!place?.isWorktree) return;
  const { base, branch } = place;
  const ticket = ticketOf(seat) ?? was?.ticket;
  const isOwnBranch = !!branch && ((was?.branch === branch && was.isOwnBranch) || (await isMadeIn(root, branch)));
  put({
    path: root,
    base,
    phase: "held",
    keys: uniq([...keys, key]),
    by: Faces.nameOf(key),
    ...filled({ project: seat.project, ticket, branch }),
    isOwnBranch,
    at: new Date().toISOString(),
  });
};

/** The worktrees a conversation changed files in since then. */
const heldBy = (key: string, since: string): string[] => {
  const keys = Moves.before(Moves.latest(key));
  return all()
    .filter((one) => one.at >= since && one.keys.some((held) => keys.includes(held)) && existsSync(one.path))
    .map(({ path }) => path);
};

/** A conversation is being removed, so a worktree nobody else works in has no job any more. */
const leave = (key: string): void => {
  const going = Moves.before(Moves.latest(key));
  for (const tree of all().filter(({ phase }) => phase === "held")) {
    const keys = tree.keys.filter((one) => !going.includes(one));
    if (keys.length < tree.keys.length) put({ ...tree, keys, phase: keys.length ? "held" : "left" });
  }
};

export const WorktreeBook = { all, baseOf, drop, heldBy, leave, note, put, repair };
