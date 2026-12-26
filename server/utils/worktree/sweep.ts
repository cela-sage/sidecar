import { existsSync } from "node:fs";
import { Pace } from "../../../lib/pace.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { onlineKeys } from "../conversation/list/index.ts";
import { hasJob } from "../conversation/list/jobs.ts";
import { Moves } from "../conversation/list/move.ts";
import { Landed } from "../git/landed.ts";
import { TaskFiles } from "../workstream/file.ts";
import { WorktreeAsk } from "./ask.ts";
import { type AgentWorktree, WorktreeBook, type WorktreePhase } from "./book.ts";
import { removeWorktree } from "./removal.ts";
import { Git } from "../../../lib/git.ts";

interface Around {
  isClosed: (ticket: string) => boolean;
  /** Whether nobody works in it any more: all its agents are gone, or they sleep and its ticket is archived. */
  isLeft: (tree: AgentWorktree) => boolean;
}

const RETRY_MS = 10 * 60_000;

const tries = Pace.tries(RETRY_MS);
const judged = new Map<string, string>();

const around = (): Around => {
  const latest = Moves.follow();
  const online = onlineKeys();
  const open = new Set(TaskFiles.all().flatMap((one) => (Workstreams.isLive(one) ? [one.slug] : [])));
  const isClosed = (ticket: string): boolean => !open.has(ticket);
  return {
    isClosed,
    isLeft: ({ keys, ticket }) =>
      !keys.some((key) => online.has(latest(key))) && ((!!ticket && isClosed(ticket)) || !keys.some(hasJob)),
  };
};

const vanished = async (tree: AgentWorktree): Promise<void> => {
  WorktreeBook.put({ ...tree, phase: "gone" });
  await WorktreeAsk.gone(tree.path);
};

const held = async (tree: AgentWorktree, { isLeft }: Around): Promise<void> => {
  if (!existsSync(tree.path)) return vanished(tree);
  if (isLeft(tree)) WorktreeBook.put({ ...tree, phase: "left" });
};

const left = async (tree: AgentWorktree): Promise<void> => {
  const { path } = tree;
  if (!existsSync(path)) return vanished(tree);
  if (!(await Git.isClean(path))) return WorktreeAsk.about({ ...tree, over: `${tree.by}'s job is over` });
  if (!tries.take(path)) return;
  const landing = await removeWorktree(tree);
  if (landing.phase !== "done") return console.error(`[worktree] keeps ${path}: ${landing.intro ?? landing.title}`);
  console.info(`[worktree] removed ${path}, since the job of ${tree.by} is over`);
  await vanished(tree);
};

// A ticket sent back is built again on its branch, so the branch waits for the ticket to be archived too.
const gone = async (tree: AgentWorktree, { isClosed }: Around): Promise<void> => {
  const { base, branch, isOwnBranch, path, ticket } = tree;
  if (existsSync(path)) return;
  if (!branch || !isOwnBranch || !existsSync(base)) return void WorktreeBook.drop(path);
  if (ticket && !isClosed(ticket)) return;
  const tips = await Landed.tipsOf({ root: base, branch });
  if (!tips) return void WorktreeBook.drop(path);
  if (judged.get(path) === tips) return;
  judged.set(path, tips);
  if (!(await Landed.isLanded({ root: base, branch }))) return;
  const { isOk, stderr } = await Git.answer({ args: ["-C", base, "branch", "-D", branch] });
  const [sha] = tips.split(" ");
  if (!isOk) return console.error(`[worktree] keeps the branch ${branch} of ${base}: ${stderr.trim()}`);
  console.info(`[worktree] deleted the branch ${branch} of ${base}, which was at ${sha}, since main has its work`);
  WorktreeBook.drop(path);
};

const STEPS: Record<WorktreePhase, (tree: AgentWorktree, now: Around) => Promise<void>> = { gone, held, left };

let isRunning = false;

/** Removes each worktree whose job is over, then its branch once main has the work. */
const sweep = async (): Promise<void> => {
  const trees = WorktreeBook.all();
  if (isRunning || !trees.length) return;
  isRunning = true;
  const now = around();
  try {
    for (const tree of trees)
      await STEPS[tree.phase](tree, now).catch((error: unknown) =>
        console.error(`[worktree] could not look after ${tree.path}`, error),
      );
  } finally {
    isRunning = false;
  }
};

export const WorktreeSweep = { sweep };
