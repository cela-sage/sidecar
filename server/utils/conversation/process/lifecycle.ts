import z from "zod";
import type { ControlAction } from "../../../../hooks/conversation/control.ts";
import { until } from "../../../../lib/polling.ts";
import { SidecarConfig } from "../../../../lib/config.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { Delivery, Presence, PresenceChange, Moved } from "../../../../shared/types/conversation/status.ts";
import { Board } from "../../board/file.ts";
import { TurnBus } from "../turn/bus.ts";
import { Follows, type FollowInput } from "../list/follow.ts";
import { deliver } from "../reach/inbox.ts";
import { jobSessionIdOf, jobStateOf, refreshJobs, type JobEntry } from "../list/jobs.ts";
import { Presences } from "../list/presence.ts";
import { Moves } from "../list/move.ts";
import { isKey, keyOf } from "../list/paths.ts";
import { Faces } from "../list/avatar.ts";
import { entryOf } from "../list/registry.ts";
import { stopSession } from "./removal.ts";
import { Roles, type Relaunch } from "./role.ts";
import { ProjectHome } from "../../project/home.ts";
import { Seating } from "../../team/seating.ts";
import { Seats } from "../../team/seats.ts";
import { transcriptOf } from "../list/transcripts.ts";
import { canWake, wake } from "../reach/wake.ts";

export interface Unclear {
  key: string;
  back: string;
}

interface Switching extends FollowInput {
  command: string;
  args?: string;
}

export type Tier = Pick<Relaunch, "model" | "effort">;

export interface Retiering extends Tier {
  key: string;
}

export interface Respawning {
  key: string;
  by?: string;
  tier?: Tier;
}

interface Fresh extends Pick<Relaunch, "agent" | "model" | "effort" | "cwd" | "project"> {
  job: JobEntry;
  name: string;
  told?: string;
}

const GONE_DEADLINE_MS = 5000;
const STOPPED_DEADLINE_MS = 60_000;
const POLL_MS = 100;
const UNDO_WITHIN_MS = 10_000;

const Flags = z.array(z.string()).catch([]);

const respawning = new Map<string, Promise<Moved>>();

const checked = (key: string, from: Presence): void => {
  if (!isKey(key)) throw new Refusal("not a session key");
  if (Presences.ofKey(key) !== from) throw new Refusal(from === "online" ? "already asleep" : "already awake");
};

const gone = (key: string, within = GONE_DEADLINE_MS): Promise<boolean> =>
  until(
    async () => {
      if (!entryOf(key)) await refreshJobs();
      return Presences.ofKey(key) === "offline";
    },
    { every: POLL_MS, within },
  );

// A stop Claude Code accepted ends in its own time, so a process past the limit is still stopping and the stop was not refused.
const kill = async (given: string): Promise<PresenceChange> => {
  const key = Moves.latest(given);
  checked(key, "online");
  const { refused, killed } = await stopSession(key);
  if (refused) throw new Refusal(refused);
  if (!(await gone(key))) {
    if (killed === false) throw new Refusal("Claude Code did not accept the stop");
    return { key, presence: "online", stopping: true };
  }
  TurnBus.republish(key);
  return { key, presence: "offline" };
};

const resume = async (key: string): Promise<PresenceChange> => {
  checked(key, "offline");
  if (!canWake(Moves.latest(key))) throw new Refusal("no job holds it and it has no conversation to wake");
  if (!(await wake(key))) throw new Refusal("the conversation did not wake up");
  return { key, presence: "online" };
};

// The mod reads the bare action under the [[sidecar]] marker as its own, so Claude never sees it.
const stop = (key: string): Promise<Delivery> => deliver({ key, text: JSON.stringify({ do: "stop" }), canWake: false });

// A command waits for the turn in flight, so the turn stops first, the way an @name interrupts it.
const switching = async ({ command, args = "", ...follow }: Switching): Promise<Moved> => {
  const { key } = follow;
  const inFlight = Follows.going(key);
  if (inFlight) return inFlight;
  const moving = Follows.follow(follow);
  void moving.catch(() => undefined);
  await stop(key);
  const sent = await deliver({ key, text: JSON.stringify({ do: "command", name: command, args }), canWake: false });
  if (sent.delivered) return moving;
  Follows.abandon(key);
  throw new Refusal("its inbox refused the command");
};

const retier = async ({ key, model, effort }: Retiering): Promise<void> => {
  const asks: ControlAction[] = [
    ...(model ? [{ do: "model" as const, model }] : []),
    ...(effort ? [{ do: "command" as const, name: "effort", args: effort }] : []),
  ];
  for (const ask of asks) {
    const sent = await deliver({ key, text: JSON.stringify(ask), canWake: false });
    if (!sent.delivered) throw new Refusal(`its inbox refused the ${ask.do === "model" ? "model" : "effort"}`);
  }
};

const clear = async (key: string): Promise<Moved> => {
  const live = entryOf(key);
  if (live && keyOf(live.id) !== key) return { from: key, to: keyOf(live.id) };
  checked(key, "online");
  return switching({ key, cause: "clear", command: "clear" });
};

const unclear = async ({ key, back }: Unclear): Promise<Moved> => {
  checked(key, "online");
  const id = transcriptOf(back)?.id;
  if (!id || Moves.latest(back) !== key) throw new Refusal("it was not cleared from that conversation");
  return switching({ key, cause: "undo", within: UNDO_WITHIN_MS, command: "resume", args: id });
};

const flagOf = (flags: string[], name: string): string | undefined => {
  const at = flags.indexOf(name);
  return at < 0 ? undefined : flags[at + 1];
};

// Respawn flags hold what the job started with, such as a QA agent's terms, while a rename changes only its name, which `claude respawn` also prefers.
const freshOf = async (key: string, tier: Tier): Promise<Fresh> => {
  const job = (await refreshJobs()).find((one) => one.key === key);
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
  const agent = flagOf(flags, "--agent") ?? Roles.agentFor(held)?.agent;
  const model = tier.model ?? flagOf(flags, "--model") ?? terms?.model;
  const effort = tier.effort ?? flagOf(flags, "--effort") ?? terms?.effort;
  const isOnTerms = seat === "IC" && model === terms?.model && effort === terms?.effort;
  const told = isOnTerms ? Seats.toldAtStart(team) : undefined;
  return {
    job,
    name,
    cwd: held?.probe ? job.cwd : await ProjectHome.folderAgain(held ?? {}, job.cwd),
    ...(held?.project && !held.probe ? { project: held.project } : {}),
    ...(told ? { told } : {}),
    ...(agent ? { agent } : {}),
    ...(model ? { model } : {}),
    ...(effort ? { effort } : {}),
  };
};

// A busy agent is respawned too, so a stop past kill's own limit is waited out rather than refused.
const stopped = async (key: string): Promise<void> => {
  if (Presences.ofKey(key) !== "online") return;
  const { stopping } = await kill(key);
  if (stopping && !(await gone(key, STOPPED_DEADLINE_MS))) throw new Refusal("it did not stop within a minute");
};

const openingOf = (by: string): string => {
  const who =
    by === "YOU"
      ? `${SidecarConfig.userAtStart()} respawned this conversation from Sidecar`
      : `${Faces.nameOf(by)} respawned this conversation on ${SidecarConfig.user()}'s Touch ID`;
  return Follows.fresh(who);
};

const fresh = async ({ key, by = "YOU", tier = {} }: Respawning): Promise<Moved> => {
  const { job, told, ...launch } = await freshOf(key, tier);
  const opening = openingOf(by);
  const note = Follows.noteOf(key, opening) ?? opening;
  const prompt = told ? `${note}\n\n${told}` : note;
  await stopped(key);
  const ran = await Roles.relaunch({ ...launch, prompt, by });
  if ("failed" in ran) throw new Refusal(`it stopped and did not start again, because ${ran.failed}`);
  if (!ran.key) throw new Refusal("it stopped, and claude started no conversation Sidecar could name");
  const moved = { from: key, to: ran.key };
  const id = jobSessionIdOf(ran.key);
  if (id) Board.carry({ from: job.id, to: id });
  Follows.moved({ ...moved, kind: "respawn", by });
  console.info(`[respawn] ${launch.name} moved from ${moved.from} to ${moved.to}, leaving job ${job.job} stopped`);
  return moved;
};

const respawn = ({ key: given, ...asked }: Respawning): Promise<Moved> => {
  const key = Moves.latest(given);
  if (!isKey(key)) return Promise.reject(new Refusal("not a session key"));
  const running = respawning.get(key) ?? fresh({ key, ...asked }).finally(() => respawning.delete(key));
  respawning.set(key, running);
  return running;
};

export const Lifecycle = { clear, kill, respawn, resume, retier, stop, stopped, unclear };
