import { existsSync } from "node:fs";
import { SidecarConfig } from "../../../lib/config.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { ChiefOfStaff } from "../chief.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { hasJob } from "../conversation/list/jobs.ts";
import { Moves } from "../conversation/list/move.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { Exec } from "../git/exec.ts";
import { Landed } from "../git/landed.ts";
import { TaskFiles } from "../workstream/file.ts";
import { type AgentWorktree, WorktreeBook, type WorktreePhase } from "./book.ts";
import { removeWorktree } from "./removal.ts";

interface Around {
  isClosed: (ticket: string) => boolean;
  /** Whether nobody works in it any more: all its agents are gone, or they sleep and its ticket is archived. */
  isLeft: (tree: AgentWorktree) => boolean;
}

const RETRY_MS = 10 * 60_000;

const tried = new Map<string, number>();
const judged = new Map<string, string>();

const around = (): Around => {
  const latest = Moves.follow();
  const online = new Set(
    liveSessions({ scope: "live" }).flatMap((one) => (one.presence === "online" ? [one.key] : [])),
  );
  const open = new Set(TaskFiles.all().flatMap((one) => (Workstreams.isLive(one) ? [one.slug] : [])));
  const isClosed = (ticket: string): boolean => !open.has(ticket);
  return {
    isClosed,
    isLeft: ({ keys, ticket }) =>
      !keys.some((key) => online.has(latest(key))) && ((!!ticket && isClosed(ticket)) || !keys.some(hasJob)),
  };
};

const unsavedOf = ({ base, branch, by, path }: AgentWorktree): string => {
  const user = SidecarConfig.user();
  const place = branch ? "" : `git -C "${path}" switch -c <branch> && `;
  return [
    `${by}'s job is over, and its git worktree ${path} still holds changes nobody committed. Sidecar removes a worktree once its job ends, and never one with such changes.`,
    `See what they are with \`git -C "${path}" status --short\` and \`git -C "${path}" diff HEAD\`, then ask ${user} once, in a line or two that say what the changes do, whether to keep them or throw them away.`,
    `To keep them: \`${place}git -C "${path}" add -A && git -C "${path}" commit -m "<what they do>"\`. Sidecar then removes the folder, and ${branch ? `the branch ${branch}` : "that branch"} keeps the work.`,
    `To throw them away, once ${user} says so: \`git -C "${base}" worktree remove --force "${path}"\`.`,
  ].join("\n\n");
};

const ask = async (tree: AgentWorktree): Promise<void> => {
  const chief = ChiefOfStaff.lasting(tree.project);
  if (tree.askedAt || !chief) return;
  const sent = await deliver({ key: chief.key, text: unsavedOf(tree) });
  if (sent.delivered) WorktreeBook.put({ ...tree, askedAt: new Date().toISOString() });
  else console.error(`[worktree] Chief of Staff did not hear about ${tree.path}: ${sent.reason}`);
};

const held = async (tree: AgentWorktree, { isLeft }: Around): Promise<void> => {
  if (!existsSync(tree.path)) return WorktreeBook.put({ ...tree, phase: "gone" });
  if (isLeft(tree)) WorktreeBook.put({ ...tree, phase: "left" });
};

const left = async (tree: AgentWorktree): Promise<void> => {
  const { path } = tree;
  if (!existsSync(path)) return WorktreeBook.put({ ...tree, phase: "gone" });
  if ((await Exec.read(path, "status", "--porcelain")).trim()) return ask(tree);
  if (Date.now() - (tried.get(path) ?? 0) < RETRY_MS) return;
  tried.set(path, Date.now());
  const landing = await removeWorktree(tree);
  if (landing.phase !== "done") return console.error(`[worktree] keeps ${path}: ${landing.intro ?? landing.title}`);
  console.info(`[worktree] removed ${path}, since the job of ${tree.by} is over`);
  WorktreeBook.put({ ...tree, phase: "gone" });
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
  const { isOk, stderr } = await Exec.ask({ args: ["-C", base, "branch", "-D", branch] });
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
