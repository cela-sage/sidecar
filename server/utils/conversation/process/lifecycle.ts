import type { ControlAction } from "../../../../hooks/conversation/control.ts";
import { until } from "../../../../lib/polling.ts";
import { SidecarConfig } from "../../../../lib/config.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { Delivery, Presence, PresenceChange, Moved } from "../../../../shared/types/conversation/status.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { TurnBus } from "../turn/bus.ts";
import { Follows, type FollowInput } from "../list/follow.ts";
import { deliver } from "../reach/inbox.ts";
import { refreshJobs } from "../list/jobs.ts";
import { Presences } from "../list/presence.ts";
import { Moves } from "../list/move.ts";
import { isKey, keyOf } from "../list/paths.ts";
import { Faces } from "../list/avatar.ts";
import { entryOf } from "../list/registry.ts";
import { stopSession } from "./removal.ts";
import { transcriptOf } from "../list/transcripts.ts";
import { FreshStart, type Tier } from "../reach/fresh.ts";
import { canWake, wake } from "../reach/wake.ts";

export interface Unclear {
  key: string;
  back: string;
}

interface Switching extends FollowInput {
  command: string;
  args?: string;
}

export interface Retiering extends Tier {
  key: string;
}

export interface Respawning {
  key: string;
  by?: string;
  tier?: Tier;
}

const GONE_DEADLINE_MS = 5000;
const STOPPED_DEADLINE_MS = 60_000;
const POLL_MS = 100;
const UNDO_WITHIN_MS = 10_000;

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

// A busy agent is respawned too, so a stop past kill's own limit is waited out rather than refused.
const stopped = async (key: string): Promise<void> => {
  if (Presences.ofKey(key) !== "online") return;
  const { stopping } = await kill(key);
  if (stopping && !(await gone(key, STOPPED_DEADLINE_MS))) throw new Refusal("it did not stop within a minute");
};

const whoOf = (by: string): string =>
  by === "YOU"
    ? `${SidecarConfig.userAtStart()} respawned this conversation from Sidecar`
    : `${Faces.nameOf(by)} respawned this conversation on ${SidecarConfig.user()}'s Touch ID`;

const fresh = async ({ key, by = "YOU", tier }: Respawning): Promise<Moved> => {
  const plan = await FreshStart.planOf({ key, who: whoOf(by), ...(tier ? { tier } : {}) });
  await stopped(key);
  const moved = await FreshStart.run({ plan, by, kind: "respawn" });
  console.info(`[respawn] ${plan.name} moved from ${moved.from} to ${moved.to}, leaving job ${plan.job.job} stopped`);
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
