import { existsSync } from "node:fs";
import { Pace } from "../../../../lib/pace.ts";
import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import { TurnBus } from "../turn/bus.ts";
import { Follows } from "../list/follow.ts";
import { sessionOf } from "../list/index.ts";
import { heldJobOf, jobStateOf, refreshJobs, startFlagOf } from "../list/jobs.ts";
import { Moves } from "../list/move.ts";
import { entryOf, keyFileOf } from "../list/registry.ts";
import { ClaudeDaemon } from "../../claude/daemon.ts";
import { Job } from "../../claude/job.ts";
import { Roles } from "../process/role.ts";
import { AgentLog } from "../../log/index.ts";
import { UninstallPass } from "../../uninstall/pass.ts";
import { WorktreeBook } from "../../worktree/book.ts";
import { ProjectHome } from "../../project/home.ts";
import { FolderMoves } from "../../project/folder/moves.ts";
import { hasTurn, transcriptOf } from "../list/transcripts.ts";
import { Host } from "../../../../lib/claude.ts";
import { FreshStart } from "./fresh.ts";

const START_MS = 30_000;
const READY_MS = 15_000;
const POLL_MS = 200;

const waking = Pace.shared<boolean>();

const isReady = (key: string): boolean => {
  const entry = entryOf(key);
  return !!entry?.messagingSocketPath && !!keyFileOf(entry.pid);
};

// `respawn` brings a job back on its key whatever it holds, a job now running another key would fork, and any other key needs a turn.
export const canWake = (key: string): boolean => {
  if (heldJobOf(key)) return true;
  if (jobStateOf(key)) return false;
  const ref = transcriptOf(key);
  return !!ref && hasTurn(ref);
};

// `respawn` runs a job's first prompt again when the conversation it had is gone, so one that answered before starts fresh instead.
const isForgotten = (key: string, job: string): boolean => !!jobStateOf(job)?.tokens && !transcriptOf(key);

const resumeArgs = ({ id, name, seat }: LiveSession): string[] => {
  const picked = Roles.agentFor(seat);
  return ["--resume", id, ...(name ? ["-n", name] : []), ...(picked?.file ? ["--agent", picked.agent] : [])];
};

const folderOf = async ({ cwd, seat }: LiveSession): Promise<string> => {
  if (existsSync(cwd)) return cwd;
  const moved = FolderMoves.placeOf(cwd);
  if (moved) {
    await WorktreeBook.repair(moved);
    return moved;
  }
  const base = WorktreeBook.baseOf(cwd);
  if (base && existsSync(base)) return base;
  const folder = await ProjectHome.folderFor(seat);
  if (folder && existsSync(folder)) return folder;
  throw new Error(`its folder ${cwd} is gone and its seat names no project folder to start in`);
};

// respawn restarts a job in its last folder with its first agent and refuses where either is gone, so that job resumes under a new key.
const start = async (session: LiveSession): Promise<string> => {
  const job = heldJobOf(session.key)?.job;
  if (job && isForgotten(session.key, job)) {
    const { key } = session;
    const prompt = FreshStart.noteFor(key, "Claude Code deleted this conversation for its age");
    const plan = await FreshStart.planOf({ key, prompt });
    const { to } = await FreshStart.run({ plan, by: "YOU", kind: "clear" });
    console.info(`[wake] ${plan.name} woke fresh as ${to}, since its conversation ${session.key} is gone`);
    return to;
  }
  const cwd = await folderOf(session);
  const isHome = cwd === session.cwd;
  const isRoleGone = !!job && Roles.isGone(startFlagOf(job, "--agent") ?? "");
  if (job && isHome && !isRoleGone) {
    await ClaudeDaemon.own();
    await Host.run(["respawn", job], { cwd, timeoutMs: START_MS });
    return session.key;
  }
  const { project, probe } = session.seat;
  return Roles.starts(async () => {
    const ran = await Job.start({ cwd, args: resumeArgs(session), ...(project && !probe ? { project } : {}) });
    if ("failed" in ran) throw new Error(ran.failed);
    const to = isHome && !isRoleGone ? undefined : ran.key;
    if (!to || to === session.key) return session.key;
    Follows.moved({ from: session.key, to, kind: "move" });
    console.info(
      `[wake] ${session.name ?? session.key} woke in ${cwd} as ${to}, since ${isHome ? "its role" : session.cwd} is gone`,
    );
    return to;
  });
};

// A job keeps its first id, so only `respawn` wakes it without a fork, and jobs are read again because the last read still says done.
const resume = async (key: string): Promise<boolean> => {
  if (isReady(key)) return true;
  await refreshJobs();
  const session = sessionOf(key, "live");
  if (!session) return false;
  const isAsleep = session.presence === "offline";
  if (isAsleep && (UninstallPass.isOpen() || !canWake(key))) return false;
  const from = Date.now();
  const now = isAsleep ? await start(session) : key;
  await Pace.until(() => isReady(now), { every: POLL_MS, within: READY_MS });
  const isUp = isReady(now);
  if (isUp) TurnBus.republish(now);
  if (isUp && isAsleep) {
    AgentLog.woke(now, Date.now() - from);
    void refreshJobs();
  }
  return isUp;
};

// Resuming a running session forks it, so wakes share one resume and a moved key wakes where it went.
export const wake = (given: string): Promise<boolean> => {
  const key = Moves.latest(given);
  return waking(key, () =>
    resume(key).catch((error: unknown) => {
      console.error(`[wake] could not resume ${key}`, error);
      return false;
    }),
  );
};
