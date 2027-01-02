import { existsSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import { uniq } from "es-toolkit";
import z from "zod";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import { TicketCards } from "../../../shared/utils/ticket/card.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Documents } from "../../db/documents.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { hasJob } from "../conversation/list/jobs.ts";
import { Moves } from "../conversation/list/move.ts";
import { GitPlace } from "../git/place.ts";
import { Seating } from "../team/seating.ts";
import { TicketTasks } from "../ticket/card/tasks.ts";
import { TaskFiles } from "../workstream/file.ts";
import { listDir } from "../../../lib/file.ts";
import { Git } from "../../../lib/git.ts";

const Phase = ["held", "left", "gone"] as const;
export type WorktreePhase = (typeof Phase)[number];

const Tree = z.object({
  path: z.string(),
  base: z.string(),
  phase: z.enum(Phase),
  keys: z.array(z.string()),
  by: z.string(),
  project: z.string().optional(),
  ticket: z.string().optional(),
  branch: z.string().optional(),
  isOwnBranch: z.boolean(),
  at: z.string(),
});
export type AgentWorktree = z.infer<typeof Tree>;

export interface WorktreeNote {
  key: string;
  root: string;
}

export interface WorktreeTaken extends WorktreeNote {
  base: string;
  branch: string;
}

const KIND = "worktree";
const HOME = join(sep, ".claude", "worktrees", sep);
const FRESH_MS = 60_000;
const TOGETHER_S = 2;

const of = (path: string): AgentWorktree | undefined => Documents.get({ kind: KIND, key: path, schema: Tree });

const all = (): AgentWorktree[] => Documents.all(KIND, Tree).map(({ value }) => value);

const put = (tree: AgentWorktree): void => Documents.put({ kind: KIND, key: tree.path, value: tree });

const drop = (path: string): boolean => Documents.drop(KIND, path);

/** Where the worktrees of a checkout are made. */
const homeIn = (base: string): string => join(base, HOME);

const baseOf = (path: string): string | undefined => (path.includes(HOME) ? path.split(HOME)[0] : undefined);

/** One in a checkout's own place for them was made through Sidecar. Any other is the user's, so Sidecar never removes it. */
const isOurs = (path: string): boolean => !!baseOf(path);

/** An agent answers for it, so it shows in Code until its folder is gone. */
const isHeld = (path: string): boolean => {
  const phase = of(path)?.phase;
  return !!phase && phase !== "gone";
};

const repair = async (path: string): Promise<void> => {
  const base = baseOf(path);
  if (!base) return;
  const trees = listDir(homeIn(base)).map((name) => join(homeIn(base), name));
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

// A team can have two tickets going, so the one whose task the agent is at comes first.
const ticketOf = (key: string, seat: Seat): string | undefined => {
  if (seat.ticket || !seat.team) return seat.ticket;
  const files = TaskFiles.all().filter(({ task }) => Workstreams.isTicket(task) && task.state === "running");
  const own = TicketCards.of({ agent: { key, seat }, cards: TicketTasks.all(), files });
  return (own ?? files.find(({ task }) => task.team === seat.team))?.slug;
};

const note = async ({ key, root }: WorktreeNote): Promise<void> => {
  const seat = Seating.of(key);
  if (!seat || seat.probe || !statSync(join(root, ".git"), { throwIfNoEntry: false })?.isFile()) return;
  const was = of(root);
  const keys = was?.phase === "held" ? was.keys : [];
  if (was && keys.includes(key) && Date.now() - Date.parse(was.at) < FRESH_MS) return;
  const place = hasJob(key) ? await GitPlace.at(root) : undefined;
  if (!place?.isWorktree) return;
  const { base, branch } = place;
  const ticket = ticketOf(key, seat) ?? was?.ticket;
  const isOwnBranch =
    isOurs(root) && !!branch && ((was?.branch === branch && was.isOwnBranch) || (await isMadeIn(root, branch)));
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

/** One the user opens is put in an agent's name, so none is left without somebody who answers for it. */
const take = ({ base, branch, key, root }: WorktreeTaken): void =>
  put({
    at: new Date().toISOString(),
    base,
    branch,
    by: Faces.nameOf(key),
    isOwnBranch: false,
    keys: [key],
    path: root,
    phase: "held",
    ...filled({ project: Seating.of(key)?.project }),
  });

const heldBy = (key: string, since: string): string[] => {
  const keys = Moves.before(Moves.latest(key));
  return all()
    .filter((one) => one.at >= since && one.keys.some((held) => keys.includes(held)) && existsSync(one.path))
    .map(({ path }) => path);
};

const leave = (key: string): void => {
  const going = Moves.before(Moves.latest(key));
  for (const tree of all().filter(({ phase }) => phase === "held")) {
    const keys = tree.keys.filter((one) => !going.includes(one));
    if (keys.length < tree.keys.length) put({ ...tree, keys, phase: keys.length ? "held" : "left" });
  }
};

export const WorktreeBook = {
  all,
  baseOf,
  drop,
  heldBy,
  homeIn,
  isHeld,
  isOurs,
  leave,
  note,
  of,
  put,
  repair,
  take,
};
