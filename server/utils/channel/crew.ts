import { difference, uniq } from "es-toolkit";
import { Refusal } from "../../../lib/refusal.ts";
import type { Killed, Resumed } from "../../../shared/types/channel.ts";
import type { Moved } from "../../../shared/types/conversation/status.ts";
import { Presences } from "../conversation/list/presence.ts";
import { Lifecycle } from "../conversation/process/lifecycle.ts";
import { Naps } from "../conversation/sleep/naps.ts";
import { TurnBus } from "../conversation/turn/bus.ts";
import { TaskLane } from "../workstream/lane.ts";
import { ChannelStore } from "./store.ts";
import { ChannelSync } from "./sync.ts";

export interface KillInput {
  given: string;
  by: string;
}

export interface ResumeInput extends KillInput {
  keys: string[];
}

const kill = async ({ given, by }: KillInput): Promise<Killed> => {
  const { file, sessions } = ChannelSync.sync(given);
  const crew = TaskLane.leadsOf(sessions, file);
  const keys = crew.filter((one) => one.presence === "online" || one.napping).map((one) => one.key);
  if (!keys.length) throw new Refusal(`no Individual Contributor of ${file.slug} is awake`, 2);
  const asleep = new Set<string>();
  const stopping = new Set<string>();
  const stop = async (key: string): Promise<void> => {
    Naps.over(key);
    if (Presences.ofKey(key) === "offline") {
      asleep.add(key);
      return TurnBus.republish(key);
    }
    if ((await Lifecycle.kill(key)).stopping) stopping.add(key);
  };
  const record = (ended: string[]): void => {
    const offline = ended.filter((key) => !stopping.has(key));
    if (offline.length) ChannelStore.append(file.slug, { kind: "offline", keys: offline, by });
  };
  const { done, refused } = await ChannelSync.settled({ keys, act: stop, record });
  ChannelSync.changed(file.slug);
  const killed = difference(done, [...stopping, ...asleep]);
  return { killed, asleep: [...asleep], stopping: [...stopping], refused };
};

const resume = async ({ given, by, keys }: ResumeInput): Promise<Resumed> => {
  const { file, sessions } = ChannelSync.sync(given);
  const crew = new Map(TaskLane.leadsOf(sessions, file).map((one) => [one.key, one]));
  const asked = uniq(keys);
  if (!asked.length) throw new Refusal("resume needs the keys the kill took", 2);
  const able = asked.filter((key) => crew.get(key)?.presence === "offline");
  const unable = difference(asked, able).map((key) => ({
    key,
    reason: crew.has(key) ? "already awake" : `not an Individual Contributor of ${file.slug}`,
  }));
  const { done, refused } = await ChannelSync.settled({
    keys: able,
    act: Lifecycle.resume,
    record: (resumed) => ChannelStore.append(file.slug, { kind: "online", keys: resumed, by }),
  });
  ChannelSync.changed(file.slug);
  return { resumed: done, refused: [...unable, ...refused] };
};

export interface MoveInput extends Moved {
  kind: "assign" | "clear" | "unclear" | "respawn" | "branch" | "move";
  by?: string;
}

const memberOf = (key: string): string[] =>
  ChannelSync.rooms().filter((slug) => ChannelSync.refold(slug).joined.has(key));

const moved = ({ from, to, kind, by = "YOU" }: MoveInput): void => {
  for (const slug of memberOf(from)) {
    ChannelStore.append(slug, kind === "branch" || kind === "move" ? { kind, from, to } : { kind, from, to, by });
    ChannelSync.changed(slug);
  }
};

export const Crew = { kill, memberOf, moved, resume };
