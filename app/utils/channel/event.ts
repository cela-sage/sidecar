import type { Channel, SystemLine } from "~~/shared/types/channel";
import { AgentActs } from "../../../shared/utils/agent-acts.ts";
import { ChannelCast, type Cast, type Speaker } from "./cast.ts";

type Kind = SystemLine["kind"];
type SystemOf<K extends Kind> = Extract<SystemLine, { kind: K }>;

/** What happened between posts, drawn as one centred line, with who did it in its tip. */
export interface NoteItem {
  kind: "note";
  id: string;
  text: string;
  tip?: string;
}

interface Happened {
  act: Kind;
  who: Speaker[];
  text: string;
  meta: string;
}

interface Said {
  keys: string[];
  text: string;
  meta: string;
}

interface SayOptions<K extends Kind> {
  line: SystemOf<K>;
  cast: Cast;
  title: string;
}

const { namesOf, speaker, you } = ChannelCast;

const who = (cast: Cast, by: string): string => (by === you.key ? "you" : speaker(cast, by).name);
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const agents = (by?: string): string[] => (by && by !== you.key ? [by] : []);

const SAY: { [K in Kind]: (options: SayOptions<K>) => Said } = {
  join: ({ line: { key, by, note }, cast }) => ({
    keys: [key],
    text: `${speaker(cast, key).name} joined`,
    meta: [...(by ? [`spawned by ${who(cast, by)}`] : []), ...(note ? [`${note}`] : [])].join(" "),
  }),
  invite: ({ line: { key, by }, cast }) => ({
    keys: [key],
    text: `${speaker(cast, key).name} joined as a guest`,
    meta: `invited by ${by ? who(cast, by) : "someone"}, and it keeps its own workstream`,
  }),
  uninvite: ({ line: { key, by }, cast }) => ({
    keys: [key],
    text: `${speaker(cast, key).name} left`,
    meta: `uninvited by ${by ? who(cast, by) : "someone"}, so an @ no longer reaches it`,
  }),
  offline: ({ line: { keys, by }, cast }) => ({
    keys,
    text: `${namesOf(cast, keys)} went offline`,
    meta: by ? `taken offline by ${who(cast, by)}` : "",
  }),
  online: ({ line: { keys, by }, cast }) => ({
    keys,
    text: `${namesOf(cast, keys)} ${keys.length === 1 ? "is" : "are"} back online`,
    meta: by ? `resumed by ${who(cast, by)}` : "",
  }),
  control: ({ line: { key, by, act }, cast }) => ({
    keys: [key],
    text: `${capital(who(cast, by))} ${AgentActs[act].done(speaker(cast, key).name)}`,
    meta: "you approved it with Touch ID",
  }),
  removed: ({ line: { keys }, cast }) => ({
    keys,
    text: `${namesOf(cast, keys)} ${keys.length === 1 ? "was" : "were"} removed`,
    meta: "the posts stay, and an @ no longer reaches them",
  }),
  leave: ({ line: { keys }, cast }) => ({
    keys,
    text: `${namesOf(cast, keys)} left`,
    meta: "its title does not place it in this domain",
  }),
  clear: ({ line: { key, by }, cast }) => ({
    keys: [key],
    text: `${capital(by ? who(cast, by) : "someone")} cleared ${speaker(cast, key).name}'s context`,
    meta: "it remembers nothing from before",
  }),
  respawn: ({ line: { key, by = you.key }, cast }) => ({
    keys: [key],
    text: `${capital(who(cast, by))} respawned ${speaker(cast, key).name}`,
    meta:
      by === you.key
        ? "it remembers nothing from before"
        : "you approved it with Touch ID, and it remembers nothing from before",
  }),
  branch: ({ line: { key }, cast }) => ({
    keys: [key],
    text: `${speaker(cast, key).name} branched`,
    meta: "it keeps what it knew, and an @ still reaches it",
  }),
  move: ({ line: { key }, cast }) => ({
    keys: [key],
    text: `${speaker(cast, key).name} moved to another conversation`,
    meta: "it keeps its name, and an @ still reaches it",
  }),
  archive: ({ line: { by }, cast, title }) => ({
    keys: agents(by),
    text: by ? `${capital(who(cast, by))} archived ${title}` : `${title} was archived`,
    meta: "restore it from Archived in the tree",
  }),
  restore: ({ line: { by }, cast, title }) => ({
    keys: agents(by),
    text: by ? `${capital(who(cast, by))} restored ${title}` : `${title} was restored`,
    meta: "its agents stay offline",
  }),
};

const say = <K extends Kind>(kind: K, options: SayOptions<K>): Said => SAY[kind](options);

const happenedOf = (line: SystemLine, { channel, cast }: { channel: Channel; cast: Cast }): Happened => {
  const { keys, text, meta } = say(line.kind, { line, cast, title: channel.title });
  return { act: line.kind, who: keys.map((key) => speaker(cast, key)), text, meta };
};

interface Tally {
  name?: string;
  text: string;
  count: number;
  went: number;
  back: number;
}

const timesOf = (count: number): string => (count === 1 ? "" : ` ${count} times`);

const tallyPhrase = ({ name, text, count, went, back }: Tally): string => {
  if (!name) return `${text}${timesOf(count)}`;
  if (!back) return `${name} went offline${timesOf(went)}`;
  if (!went) return `${name} came back online${timesOf(back)}`;
  return `${name} went offline and came back${timesOf(went)}`;
};

const foldTextOf = (lines: Happened[]): string => {
  const tallies = new Map<string, Tally>();
  for (const { act, who, text } of lines) {
    const isPresence = act === "offline" || act === "online";
    for (const one of isPresence ? who : [undefined]) {
      const key = one ? `presence:${one.key}` : `line:${text}`;
      const tally = tallies.get(key) ?? { name: one?.name, text, count: 0, went: 0, back: 0 };
      tally.count += 1;
      if (act === "offline") tally.went += 1;
      if (act === "online") tally.back += 1;
      tallies.set(key, tally);
    }
  }
  return [...tallies.values()]
    .map((tally, at) => {
      const phrase = tallyPhrase(tally);
      return at && phrase.startsWith("You ") ? `you${phrase.slice(3)}` : phrase;
    })
    .join(", ");
};

const noteOf = (lines: SystemLine[], context: { channel: Channel; cast: Cast }): NoteItem[] => {
  const all = lines.map((line) => happenedOf(line, context));
  const [first] = lines;
  const [one] = all;
  if (!first || !one) return [];
  if (all.length > 1) return [{ kind: "note", id: first.id, text: foldTextOf(all) }];
  return [{ kind: "note", id: first.id, text: one.text, ...(one.meta ? { tip: capital(one.meta) } : {}) }];
};

export const ChannelEvent = { noteOf };
