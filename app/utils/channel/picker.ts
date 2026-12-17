import type { Channel } from "~~/shared/types/channel";
import type { Project } from "~~/shared/types/workstream/state";
import { Handles } from "../../../shared/utils/handles.ts";
import { ChannelCast, type Cast, type Speaker, type Tone } from "./cast.ts";
import { andList } from "../text/label.ts";

export interface ChannelPick {
  key: string;
  handle: string;
  section: "in" | "out";
  speaker?: Speaker;
  name: string;
  work: string;
  note: string;
  isUrgent: boolean;
}

export interface OfferInput {
  channel: Channel;
  cast: Cast;
  query: string;
  busy: Set<string>;
  projects: Project[];
}

const OUTSIDE_MAX = 6;
const WORD = /^[\p{L}\p{N}_-]+$/u;
const QUIET = "no @ · notifies no one";

// The project the channel's members work in, read from the cast, which holds each one's seat.
const homeOf = (channel: Channel, cast: Cast): string | undefined =>
  channel.members.map((one) => cast.get(one.key)?.project).find(Boolean);

const tokenOf = (projects: Project[], key: string): string => projects.find((one) => one.key === key)?.token ?? key;

const raisersOf = (channel: Channel): Set<string> => {
  const raised = new Set(channel.raised);
  const posts = [
    ...channel.lines.flatMap((one) => (one.kind === "post" ? [one] : [])),
    ...Object.values(channel.threads).flat(),
  ];
  return new Set(posts.filter((one) => raised.has(one.id)).map((one) => one.by));
};

// A member's name wins on the server, so only an outside name that someone else shares goes in as the key.
const handleOf = (one: Speaker, cast: Cast): string => {
  const lower = one.name.toLowerCase();
  const rivals = [...cast.values()].filter(
    (other) => other.key !== one.key && other.kind !== "you" && (!one.isMember || other.isMember),
  );
  const isClear = WORD.test(one.name) && !rivals.some((other) => other.name.toLowerCase() === lower);
  return isClear ? `@${one.name}` : `@${one.key}`;
};

const offer = ({ channel, cast, query, busy, projects }: OfferInput): ChannelPick[] => {
  const needle = query.toLowerCase();
  const fits = (one: Speaker): boolean => one.name.toLowerCase().includes(needle);
  const raisers = raisersOf(channel);
  const members = channel.members.map((one) => ChannelCast.speaker(cast, one.key)).sort(ChannelCast.byName);
  const online = members.filter((one) => one.presence === "online");
  const noteOf = ({ key, presence }: Speaker): string => {
    if (raisers.has(key)) return "waits on you";
    if (presence === "offline") return "offline · wakes";
    return busy.has(key) ? "working" : "idle";
  };
  const inside = members.filter(fits).map((one): ChannelPick => ({
    key: one.key,
    handle: handleOf(one, cast),
    section: "in",
    speaker: one,
    name: one.name,
    work: one.work,
    note: noteOf(one),
    isUrgent: raisers.has(one.key),
  }));
  const everyone: ChannelPick = {
    key: "all",
    handle: "@all",
    section: "in",
    name: "@all",
    work: "everyone in the channel",
    note: `notifies ${online.length}`,
    isUrgent: false,
  };
  const home = homeOf(channel, cast);
  const outside = [...cast.values()]
    .filter((one) => !one.isMember && one.kind === "agent" && !!one.face && one.presence === "online" && fits(one))
    .sort(ChannelCast.byName)
    .slice(0, OUTSIDE_MAX)
    .map((one): ChannelPick => ({
      key: one.key,
      handle: handleOf(one, cast),
      section: "out",
      speaker: one,
      name: one.name,
      work: one.project && one.project !== home ? `${one.work} · ${tokenOf(projects, one.project)}` : one.work,
      note: "one read",
      isUrgent: false,
    }));
  return [...inside, ...(online.length && "all".startsWith(needle) ? [everyone] : []), ...outside];
};

const reachOf = (text: string, cast: Cast): string => {
  const marks = Handles.of(text).flatMap(({ word }) => ChannelCast.markOf(word, cast) ?? []);
  const names = (tone: Tone): string[] => [
    ...new Set(marks.flatMap(({ speaker, tone: was }) => (speaker && was === tone ? [speaker.name] : []))),
  ];
  const [members, outside, removed] = [names("agent"), names("out"), names("removed")];
  const listed = members.length ? `notifies ${andList(members)}` : "";
  const notified = marks.some((one) => one.tone === "all") ? "notifies everyone" : listed;
  const read = outside.length ? `${andList(outside)} ${outside.length === 1 ? "gets" : "get"} one read` : "";
  const gone = removed.length ? `${andList(removed)} ${removed.length === 1 ? "was" : "were"} removed` : "";
  return [notified, read, gone].filter(Boolean).join(" · ") || QUIET;
};

export const ChannelPicker = { offer, quiet: QUIET, reachOf };
