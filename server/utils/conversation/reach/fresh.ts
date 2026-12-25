import z from "zod";
import { Refusal } from "../../../../lib/refusal.ts";
import type { Moved } from "../../../../shared/types/conversation/status.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Board } from "../../board/file.ts";
import { ProjectHome } from "../../project/home.ts";
import { Seating } from "../../team/seating.ts";
import { Seats } from "../../team/seats.ts";
import { GlobalConfig } from "../../claude/global-config.ts";
import type { MoveInput } from "../../channel/post.ts";
import { Follows } from "../list/follow.ts";
import { freshJobOf, jobSessionIdOf, jobStateOf, type JobEntry } from "../list/jobs.ts";
import { Roles, type Relaunch } from "../process/role.ts";

export type Tier = Pick<Relaunch, "model" | "effort">;

export interface FreshAsk {
  key: string;
  /** What happened to the old conversation, as the start of a sentence to the agent. */
  who: string;
  tier?: Tier;
}

export interface FreshPlan extends Omit<Relaunch, "by" | "name"> {
  key: string;
  job: JobEntry;
  name: string;
}

export interface FreshRun {
  plan: FreshPlan;
  by: string;
  kind: MoveInput["kind"];
}

const Flags = z.array(z.string()).catch([]);

const flagOf = (flags: string[], name: string): string | undefined => {
  const at = flags.indexOf(name);
  return at < 0 ? undefined : flags[at + 1];
};

/** Respawn flags hold what the job started with, such as a QA agent's terms, while a rename changes only its name, which `claude respawn` also prefers. */
const planOf = async ({ key, who, tier = {} }: FreshAsk): Promise<FreshPlan> => {
  const job = await freshJobOf(key);
  if (!job?.background) throw new Refusal("only a background session can be respawned");
  const state = jobStateOf(job.job);
  const isolation = state?.bgIsolation;
  if (isolation && isolation !== "none")
    throw new Refusal(`it runs in ${String(isolation)} isolation, which a new job would not own`);
  const flags = Flags.parse(state?.respawnFlags);
  const name = job.name ?? flagOf(flags, "--name");
  if (!name || !job.cwd) throw new Refusal("its job holds no title or folder to start again in");
  const held = Seating.of(key);
  const seat = held?.role;
  const team = held?.team;
  const terms = seat ? Seats.termsOf(seat, team) : undefined;
  const isYours = GlobalConfig.isYours({ key, seat: held });
  const ran = flagOf(flags, "--agent");
  const agent = (isYours ? ran : Roles.known(ran)) ?? Roles.agentFor(held)?.agent;
  const model = tier.model ?? flagOf(flags, "--model") ?? terms?.model;
  const effort = tier.effort ?? flagOf(flags, "--effort") ?? terms?.effort;
  const isOnTerms = seat === "IC" && model === terms?.model && effort === terms?.effort;
  const told = isOnTerms ? Seats.toldAtStart(team) : undefined;
  const opening = Follows.fresh(who);
  const note = Follows.noteOf(key, opening) ?? opening;
  return {
    key,
    job,
    name,
    prompt: told ? `${note}\n\n${told}` : note,
    isYours,
    cwd: held?.probe ? job.cwd : await ProjectHome.folderAgain(held ?? {}, job.cwd),
    ...(held?.project && !held.probe ? { project: held.project } : {}),
    ...filled({ agent, model, effort }),
  };
};

/** Starts the agent in a new conversation that keeps who it is, once its old process is gone. */
const run = async ({ plan, by, kind }: FreshRun): Promise<Moved> => {
  const { key, job, ...launch } = plan;
  const ran = await Roles.relaunch({ ...launch, by });
  if ("failed" in ran) throw new Refusal(`it stopped and did not start again, because ${ran.failed}`);
  if (!ran.key) throw new Refusal("it stopped, and claude started no conversation Sidecar could name");
  const moved = { from: key, to: ran.key };
  const id = jobSessionIdOf(ran.key);
  if (id) Board.carry({ from: job.id, to: id });
  Follows.moved({ ...moved, kind, ...(kind === "respawn" ? { by } : {}) });
  return moved;
};

export const FreshStart = { planOf, run };
