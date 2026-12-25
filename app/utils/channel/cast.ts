import type { Channel } from "~~/shared/types/channel";
import type { AgentFace, AgentPresence, LiveSession } from "~~/shared/types/conversation/status";
import type { Role } from "~~/shared/types/workstream/state";
import { Handles } from "../../../shared/utils/handles.ts";
import { andList } from "../../../shared/utils/text.ts";

export type Tone = "agent" | "all" | "boss" | "out" | "removed";

export interface Speaker {
  key: string;
  kind: "you" | "assistant" | "agent";
  name: string;
  work: string;
  role?: Role;
  face?: AgentFace;
  project?: string;
  isMember: boolean;
  presence: AgentPresence;
}

export type Cast = Map<string, Speaker>;

export interface HandleMark {
  tone: Tone;
  tip: string;
  label?: string;
  speaker?: Speaker;
}

export interface ToneRange {
  start: number;
  end: number;
  tone: Tone;
}

interface Face {
  key: string;
  title: string;
  role?: Role;
  project?: string;
  agent?: AgentFace;
  presence: AgentPresence;
  isMember: boolean;
}

const YOU: Speaker = { key: "YOU", kind: "you", name: "You", work: "", isMember: false, presence: "online" };
const RANK: Record<AgentPresence, number> = { online: 0, offline: 1, removed: 2 };
const NAMES: Partial<Record<Role, string>> = { EA: "Chief of Staff", OA: "Little Chief of Staff" };
const KEY = /^[0-9a-f]{8}$/;

const speakerOf = ({ key, title, role, project, agent, presence, isMember }: Face): Speaker => {
  const work = title;
  const kind = role === "EA" ? "assistant" : "agent";
  return {
    key,
    kind,
    work,
    presence,
    isMember,
    name: (role && NAMES[role]) ?? agent?.name ?? (work || key),
    ...(role ? { role } : {}),
    ...(agent ? { face: agent } : {}),
    ...(project ? { project } : {}),
  };
};

const castOf = (channel: Pick<Channel, "members" | "removed">, sessions: LiveSession[]): Cast => {
  const cast: Cast = new Map([[YOU.key, YOU]]);
  const projectOf = (key: string): Pick<Speaker, "project"> => {
    const project = cast.get(key)?.project;
    return project ? { project } : {};
  };
  for (const { key, name = "", agent, presence, seat } of sessions) {
    const face = { key, title: name, presence, isMember: false, ...(seat?.project ? { project: seat.project } : {}) };
    cast.set(key, speakerOf({ ...face, ...(seat?.role ? { role: seat.role } : {}), ...(agent ? { agent } : {}) }));
  }
  for (const { key, title, role, agent } of channel.removed) {
    const face = { key, title, role, presence: "removed" as const, isMember: false, ...projectOf(key) };
    cast.set(key, speakerOf({ ...face, ...(agent ? { agent } : {}) }));
  }
  for (const { key, title, role, agent, presence } of channel.members) {
    const face = { key, title, role, presence, isMember: true, ...projectOf(key) };
    cast.set(key, speakerOf({ ...face, ...(agent ? { agent } : {}) }));
  }
  return cast;
};

const speaker = (cast: Cast, key: string): Speaker =>
  cast.get(key) ?? { key, kind: "agent", name: key, work: "", isMember: false, presence: "offline" };

export interface SpeakerInOptions {
  key: string;
  removed?: Channel["removed"];
  sessions: LiveSession[];
}

const speakerIn = ({ key, removed = [], sessions }: SpeakerInOptions): Speaker => {
  const own = sessions.filter((one) => one.key === key);
  return speaker(castOf({ members: [], removed }, own), key);
};

const byName = (a: Speaker, b: Speaker): number => RANK[a.presence] - RANK[b.presence] || a.name.localeCompare(b.name);

const tipOf = ({ name, work, presence }: Speaker): string =>
  [name, work, presence === "online" ? "" : presence].filter(Boolean).join(" · ");

const namesOf = (cast: Cast, keys: string[]): string => andList(keys.map((key) => speaker(cast, key).name));

const toneOf = ({ presence, isMember }: Speaker): Tone => {
  if (presence === "removed") return "removed";
  return isMember ? "agent" : "out";
};

// The server resolves a handle in this order too: a key, a member, a live name outside, then the channel's removed one, since a removed agent gives its name back.
const markOf = (word: string, cast: Cast): HandleMark | undefined => {
  const lower = word.toLowerCase();
  if (lower === "all") return { tone: "all", tip: "Everyone in the channel" };
  if (lower === "boss") return { tone: "boss", tip: "Raises it to you" };
  const isNamed = ({ face, name }: Speaker): boolean =>
    [name, face?.name].some((given) => given?.toLowerCase() === lower);
  const named = [...cast.values()].filter((one) => one !== YOU && isNamed(one));
  const outside = named.filter((one) => !one.isMember && one.presence !== "removed");
  const gone = named.find((one) => one.presence === "removed");
  const alive = outside.length === 1 ? outside[0] : undefined;
  const picked = named.find((one) => one.isMember) ?? (outside.length ? alive : gone);
  const hit = KEY.test(lower) ? cast.get(lower) : picked;
  if (!hit) return undefined;
  return { tone: toneOf(hit), tip: tipOf(hit), speaker: hit, ...(KEY.test(lower) ? { label: `@${hit.name}` } : {}) };
};

const tonesOf = (text: string, cast: Cast): ToneRange[] =>
  Handles.of(text).flatMap(({ start, end, word }) => {
    const mark = markOf(word, cast);
    return mark ? [{ start, end, tone: mark.tone }] : [];
  });

export interface Aim {
  key: string;
  name: string;
  rest: string;
  presence: AgentPresence;
}

const aimOf = (text: string, cast: Cast): Aim | undefined => {
  for (const { start, end, word } of Handles.of(text)) {
    const speaker = markOf(word, cast)?.speaker;
    if (!speaker) continue;
    const rest = [text.slice(0, start).trimEnd(), text.slice(end).trimStart()].filter(Boolean).join(" ");
    return { key: speaker.key, name: speaker.name, rest, presence: speaker.presence };
  }
  return undefined;
};

export const ChannelCast = { aimOf, byName, castOf, markOf, namesOf, speaker, speakerIn, tonesOf, you: YOU };
