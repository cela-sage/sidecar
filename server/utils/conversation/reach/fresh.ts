import { omit } from "es-toolkit";
import { Refusal } from "../../../../lib/refusal.ts";
import type { Moved } from "../../../../shared/types/conversation/status.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { ProjectHome } from "../../project/home.ts";
import { Seating } from "../../team/seating.ts";
import { Seats } from "../../team/seats.ts";
import type { MoveInput } from "../../channel/crew.ts";
import { Follows } from "../list/follow.ts";
import { freshJobOf, jobStateOf, startFlagOf, type JobEntry } from "../list/jobs.ts";
import { Roles, type Relaunch } from "../process/role.ts";

export type Tier = Pick<Relaunch, "model" | "effort">;

export interface FreshAsk {
  key: string;
  prompt: string;
  told?: string;
  from?: string;
  cwd?: string;
  tier?: Tier;
}

export interface FreshPlan extends Omit<Relaunch, "by"> {
  key: string;
  job: JobEntry;
}

export interface FreshRun {
  plan: FreshPlan;
  by: string;
  kind: MoveInput["kind"];
  keep?: (moved: Moved) => void;
}

const noteFor = (key: string, who: string): string => {
  const opening = Follows.fresh(who);
  return Follows.noteOf(key, opening) ?? opening;
};

/** Respawn flags hold what the job started with, such as another model than its role's, while a rename changes only its name, which `claude respawn` also prefers. */
const planOf = async ({ key, prompt, told: given, from, cwd, tier = {} }: FreshAsk): Promise<FreshPlan> => {
  const job = await freshJobOf(key);
  if (!job?.background) throw new Refusal("only a background session can be respawned");
  const state = jobStateOf(job.job);
  const isolation = state?.bgIsolation;
  if (isolation && isolation !== "none")
    throw new Refusal(`it runs in ${String(isolation)} isolation, which a new job would not own`);
  const name = job.name ?? startFlagOf(job.job, "--name");
  if (!name || !job.cwd) throw new Refusal("its job holds no title or folder to start again in");
  const held = Seating.of(key);
  if (!held) throw new Refusal("it holds no seat");
  const { probe, project, role, team } = held;
  const terms = Seats.termsOf(role, team);
  const began = startFlagOf(job.job, "--agent");
  const agent = began && !Roles.isGone(began) ? began : Roles.agentFor(held)?.agent;
  const model = tier.model ?? startFlagOf(job.job, "--model") ?? terms.model;
  const effort = tier.effort ?? startFlagOf(job.job, "--effort") ?? terms.effort;
  const isOnTerms = role === "IC" && model === terms.model && effort === terms.effort;
  const told = given ?? (isOnTerms ? Seats.toldAtStart(team) : undefined);
  return {
    key,
    job,
    name,
    prompt: told ? `${prompt}\n\n${told}` : prompt,
    cwd: cwd ?? (probe ? job.cwd : await ProjectHome.folderAgain(held, job.cwd)),
    ...(project && !probe ? { project } : {}),
    ...filled({ agent, model, effort, from }),
  };
};

const begin = async ({ plan, by, kind, keep }: FreshRun): Promise<Moved> => {
  const { key } = plan;
  const ran = await Roles.relaunch({ ...omit(plan, ["job", "key"]), by });
  if ("failed" in ran) throw new Refusal(`it stopped and did not start again, because ${ran.failed}`);
  if (!ran.key) throw new Refusal("it stopped, and claude started no conversation Sidecar could name");
  const moved = { from: key, to: ran.key };
  keep?.(moved);
  Follows.moved({ ...moved, kind, ...(kind === "clear" ? {} : { by }) });
  return moved;
};

const run = (asked: FreshRun): Promise<Moved> => Roles.starts(() => begin(asked));

export const FreshStart = { noteFor, planOf, run };
