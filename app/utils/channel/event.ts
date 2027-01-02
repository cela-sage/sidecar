import type { Channel, SystemLine } from "~~/shared/types/channel";
import { AgentActs } from "../../../shared/utils/agent-acts.ts";
import { does } from "../../../shared/utils/text.ts";
import { capital } from "../text/label.ts";
import { ChannelCast, type Cast } from "./cast.ts";

export type ToldLine = Exclude<SystemLine, { kind: "offline" | "online" }>;

type Kind = ToldLine["kind"];
type SystemOf<K extends Kind> = Extract<ToldLine, { kind: K }>;

export interface NoteItem {
  kind: "note";
  id: string;
  text: string;
  tip?: string;
}

interface Said {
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

const SAY: { [K in Kind]: (options: SayOptions<K>) => Said } = {
  join: ({ line: { key, by, note }, cast }) => ({
    text: `${speaker(cast, key).name} joined`,
    meta: [...(by ? [`spawned by ${who(cast, by)}`] : []), ...(note ? [`${note}`] : [])].join(" "),
  }),
  invite: ({ line: { key, by }, cast }) => ({
    text: `${speaker(cast, key).name} joined as a guest`,
    meta: `invited by ${by ? who(cast, by) : "someone"}, and it keeps its own workstream`,
  }),
  uninvite: ({ line: { key, by }, cast }) => ({
    text: `${speaker(cast, key).name} left`,
    meta: `uninvited by ${by ? who(cast, by) : "someone"}, so an @ no longer reaches it`,
  }),
  control: ({ line: { key, by, act }, cast }) => ({
    text: `${capital(who(cast, by))} ${AgentActs[act].done(speaker(cast, key).name)}`,
    meta: "you approved it with Touch ID",
  }),
  removed: ({ line: { keys }, cast }) => ({
    text: `${namesOf(cast, keys)} ${does(keys.length, "was")} removed`,
    meta: "the posts stay, and an @ no longer reaches them",
  }),
  leave: ({ line: { keys }, cast }) => ({
    text: `${namesOf(cast, keys)} left`,
    meta: "its title does not place it in this domain",
  }),
  clear: ({ line: { key, by }, cast }) => ({
    text: by
      ? `${capital(who(cast, by))} cleared ${speaker(cast, key).name}'s context`
      : `${speaker(cast, key).name}'s context was cleared`,
    meta: "it remembers nothing from before",
  }),
  respawn: ({ line: { key, by = you.key }, cast }) => ({
    text: `${capital(who(cast, by))} respawned ${speaker(cast, key).name}`,
    meta:
      by === you.key
        ? "it remembers nothing from before"
        : "you approved it with Touch ID, and it remembers nothing from before",
  }),
  assign: ({ line: { key, by = you.key }, cast }) => ({
    text: `${capital(who(cast, by))} gave ${speaker(cast, key).name} a new job`,
    meta: "it starts in an empty chat, with what it remembers",
  }),
  branch: ({ line: { key }, cast }) => ({
    text: `${speaker(cast, key).name} branched`,
    meta: "it keeps what it knew, and an @ still reaches it",
  }),
  move: ({ line: { key }, cast }) => ({
    text: `${speaker(cast, key).name} moved to another conversation`,
    meta: "it keeps its name, and an @ still reaches it",
  }),
  archive: ({ line: { by }, cast, title }) => ({
    text: by ? `${capital(who(cast, by))} archived ${title}` : `${title} was archived`,
    meta: "restore it from Archived in the tree",
  }),
  restore: ({ line: { by }, cast, title }) => ({
    text: by ? `${capital(who(cast, by))} restored ${title}` : `${title} was restored`,
    meta: "its agents stay asleep",
  }),
};

const say = <K extends Kind>(kind: K, options: SayOptions<K>): Said => SAY[kind](options);

const timesOf = (count: number): string => (count === 1 ? "" : ` ${count} times`);

const foldTextOf = (lines: Said[]): string => {
  const counts = new Map<string, number>();
  for (const { text } of lines) counts.set(text, (counts.get(text) ?? 0) + 1);
  return [...counts]
    .map(([text, count], at) => {
      const phrase = `${text}${timesOf(count)}`;
      return at && phrase.startsWith("You ") ? `you${phrase.slice(3)}` : phrase;
    })
    .join(", ");
};

const isTold = (line: SystemLine): line is ToldLine => line.kind !== "offline" && line.kind !== "online";

const noteOf = (lines: ToldLine[], { channel, cast }: { channel: Channel; cast: Cast }): NoteItem[] => {
  const all = lines.map((line) => say(line.kind, { line, cast, title: channel.title }));
  const [first] = lines;
  const [one] = all;
  if (!first || !one) return [];
  if (all.length > 1) return [{ kind: "note", id: first.id, text: foldTextOf(all) }];
  return [{ kind: "note", id: first.id, text: one.text, ...(one.meta ? { tip: capital(one.meta) } : {}) }];
};

export const ChannelEvent = { isTold, noteOf };
