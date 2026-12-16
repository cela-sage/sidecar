import type { Channel, ChannelLine, ChannelPost, SystemLine } from "~~/shared/types/channel";
import type { ArtifactTask } from "../../../shared/types/workstream/state.ts";
import { AgentActs } from "../../../shared/utils/agent-acts.ts";
import { AttachedFiles } from "../../../shared/utils/attachment/attached.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { When } from "../when.ts";
import { UploadedFiles } from "../../../shared/utils/attachment/uploaded.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { ChannelCast, type Cast, type Speaker } from "./cast.ts";
import { andList, shorten } from "../text/label.ts";
import type { TaskMeta } from "../workstream/look.ts";

export type ChannelTab = "arts" | "dms" | "document" | "messages";
export type Raise = "none" | "waiting" | "answered";

export interface OutsideCard {
  key: string;
  name: string;
  read?: string;
  lines: number;
}

export interface ThreadSummary {
  count: number;
  last: string;
  who: Speaker[];
  isWaiting: boolean;
}

export interface ReactionItem {
  emoji: string;
  code?: string;
  count: number;
  own: boolean;
  names: string;
  gone: boolean;
}

export interface PostItem {
  kind: "post";
  id: string;
  at: string;
  speaker: Speaker;
  text: string;
  pictures: string[];
  pages: string[];
  raise: Raise;
  reactions: ReactionItem[];
  answered?: string;
  reach?: string;
  outside: OutsideCard[];
  thread?: ThreadSummary;
  replyTo?: { id: string; text: string };
  isBroadcast: boolean;
  isFinished: boolean;
  isLastReport: boolean;
  opensGroup: boolean;
}

export interface SystemItem {
  kind: "system";
  id: string;
  at: string;
  act: Kind | "picked";
  who: Speaker[];
  text: string;
  meta: string;
}

export interface FoldItem {
  kind: "fold";
  id: string;
  at: string;
  until: string;
  text: string;
  lines: SystemItem[];
}

export interface DividerItem {
  kind: "divider";
  id: string;
  text: string;
}

export type ChannelItem = PostItem | SystemItem | DividerItem;
export type StreamItem = ChannelItem | FoldItem;

export interface DmItem {
  id: string;
  pair: [Speaker, Speaker];
  names: string;
  last: string;
  at: string;
  messages: { at: string; from: Speaker; text: string }[];
}

export interface Crew {
  speakers: Speaker[];
}

export interface StreamOptions {
  channel: Channel;
  cast: Cast;
  since?: string;
  now?: Date;
}

interface Context {
  channel: Channel;
  cast: Cast;
  raised: Set<string>;
}

type Kind = SystemLine["kind"];
type SystemOf<K extends Kind> = Extract<SystemLine, { kind: K }>;
type Said = Pick<SystemItem, "text" | "meta"> & { keys: string[] };

const { namesOf, speaker, you } = ChannelCast;

const everyLine = (channel: Channel): { at: string }[] => [...channel.lines, ...Object.values(channel.threads).flat()];

const REPLY_TO_MAX = 80;

const headOf = (channel: Channel, id: string): ChannelPost | undefined =>
  channel.lines.find((one): one is ChannelPost => one.kind === "post" && one.id === id && !one.thread);

const shownOf = ({ by, text }: ChannelPost): ReturnType<typeof AttachedFiles.mediaOf> =>
  AttachedFiles.mediaOf(text, (path) => by !== you.key || !!UploadedFiles.srcOf(path));

const aboutOf = (post: ChannelPost): string => {
  const { text, paths, pages } = shownOf(post);
  return text || ([...paths, ...pages][0]?.split("/").at(-1) ?? "");
};

const raiseOf = (post: ChannelPost, raised: Set<string>): Raise => {
  if (raised.has(post.id)) return "waiting";
  return post.reach.boss && post.answered ? "answered" : "none";
};

export interface ChannelViewReachOptions {
  post: ChannelPost;
  cast: Cast;
  picked: string[];
}

const reachOf = ({ post, cast, picked }: ChannelViewReachOptions): string | undefined => {
  const { all, boss, notified, missed, repeated, outside } = post.reach;
  if (boss) return undefined;
  const away = new Set([...picked, ...outside.map((one) => one.key)]);
  const named = (keys: string[]): string =>
    namesOf(
      cast,
      keys.filter((key) => !away.has(key)),
    );
  const reached = all ? "Notified everyone" : named(notified) && `Notified ${named(notified)}`;
  const lost = named(missed) && `missed ${named(missed)}`;
  const dropped = named(repeated) && `dropped for ${named(repeated)} as a repeat`;
  return [reached, lost, dropped].filter(Boolean).join(" · ") || undefined;
};

const summaryOf = (replies: ChannelPost[], { cast, raised }: Context): ThreadSummary => ({
  count: replies.length,
  last: replies.at(-1)?.at ?? "",
  who: [...new Set(replies.map((one) => one.by))].slice(0, 3).map((key) => speaker(cast, key)),
  isWaiting: replies.some((one) => raised.has(one.id)),
});

const reactionsOf = (post: ChannelPost, cast: Cast): ReactionItem[] =>
  (post.reactions ?? []).map(({ emoji, code, by }) => {
    const others = by.filter((key) => key !== you.key).map((key) => speaker(cast, key));
    const own = others.length < by.length;
    const names = own && !others.length ? "You" : andList([...others.map((one) => one.name), ...(own ? ["you"] : [])]);
    const gone = by.every((key) => speaker(cast, key).presence === "removed");
    return { emoji, ...(code ? { code } : {}), count: by.length, own, names, gone };
  });

const lastPostOf = (channel: Channel, by: string): string | undefined => {
  const posts = [...channel.lines, ...Object.values(channel.threads).flat()].filter(
    (one): one is ChannelPost => one.kind === "post" && one.by === by,
  );
  let last: ChannelPost | undefined;
  for (const one of posts) if (!last || one.at >= last.at) last = one;
  return last?.id;
};

export interface ChannelViewPostOptions {
  post: ChannelPost;
  context: Context;
  picked?: string[];
}

const postOf = ({ post, context, picked = [] }: ChannelViewPostOptions): PostItem => {
  const { channel, cast, raised } = context;
  const replies = post.thread ? [] : (channel.threads[post.id] ?? []);
  const reach = reachOf({ post, cast, picked });
  const lines = everyLine(channel).filter((one) => one.at <= post.at).length;
  const head = post.thread && post.broadcast ? headOf(channel, post.thread) : undefined;
  const { text, paths, pages } = shownOf(post);
  return {
    kind: "post",
    id: post.id,
    at: post.at,
    speaker: speaker(cast, post.by),
    text,
    pictures: paths,
    pages,
    raise: raiseOf(post, raised),
    reactions: reactionsOf(post, cast),
    outside: post.reach.outside.map((one) => ({
      key: one.key,
      name: speaker(cast, one.key).name,
      lines,
      ...(one.read ? { read: one.read } : {}),
    })),
    isBroadcast: !!post.broadcast,
    isFinished: !!post.finished,
    isLastReport: !!post.finished && lastPostOf(channel, post.by) === post.id,
    opensGroup: true,
    ...(post.answered ? { answered: post.answered } : {}),
    ...(reach ? { reach } : {}),
    ...(replies.length ? { thread: summaryOf(replies, context) } : {}),
    ...(head ? { replyTo: { id: head.id, text: shorten(Plain.of(aboutOf(head)), REPLY_TO_MAX) } } : {}),
  };
};

const who = (cast: Cast, by: string): string => (by === you.key ? "you" : speaker(cast, by).name);
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const agents = (by?: string): string[] => (by && by !== you.key ? [by] : []);

export interface ChannelViewSayOptions<K extends Kind> {
  line: SystemOf<K>;
  cast: Cast;
  title: string;
}

const SAY: { [K in Kind]: (options: ChannelViewSayOptions<K>) => Said } = {
  join: ({ line: { key, by, note }, cast }) => ({
    keys: [key],
    text: `${speaker(cast, key).name} joined`,
    meta: [...(by ? [`· spawned by ${who(cast, by)}`] : []), ...(note ? [`· ${note}`] : [])].join(" "),
  }),
  invite: ({ line: { key, by }, cast }) => ({
    keys: [key],
    text: `${speaker(cast, key).name} joined as a guest`,
    meta: `· invited by ${by ? who(cast, by) : "someone"}, and it keeps its own workstream`,
  }),
  uninvite: ({ line: { key, by }, cast }) => ({
    keys: [key],
    text: `${speaker(cast, key).name} left`,
    meta: `· uninvited by ${by ? who(cast, by) : "someone"}, so an @ no longer reaches it`,
  }),
  offline: ({ line: { keys, by }, cast }) => ({
    keys,
    text: `${namesOf(cast, keys)} went offline`,
    meta: by ? `· taken offline by ${who(cast, by)}` : "",
  }),
  online: ({ line: { keys, by }, cast }) => ({
    keys,
    text: `${namesOf(cast, keys)} ${keys.length === 1 ? "is" : "are"} back online`,
    meta: by ? `· resumed by ${who(cast, by)}` : "",
  }),
  control: ({ line: { key, by, act }, cast }) => ({
    keys: [key],
    text: `${capital(who(cast, by))} ${AgentActs[act].done(speaker(cast, key).name)}`,
    meta: "· you approved it with Touch ID",
  }),
  removed: ({ line: { keys }, cast }) => ({
    keys,
    text: `${namesOf(cast, keys)} ${keys.length === 1 ? "was" : "were"} removed`,
    meta: "· the posts stay, and an @ no longer reaches them",
  }),
  leave: ({ line: { keys }, cast }) => ({
    keys,
    text: `${namesOf(cast, keys)} left`,
    meta: "· its title does not place it in this domain",
  }),
  clear: ({ line: { key, by }, cast }) => ({
    keys: [key],
    text: `${capital(by ? who(cast, by) : "someone")} cleared ${speaker(cast, key).name}'s context`,
    meta: "· it remembers nothing from before",
  }),
  respawn: ({ line: { key, by = you.key }, cast }) => ({
    keys: [key],
    text: `${capital(who(cast, by))} respawned ${speaker(cast, key).name}`,
    meta:
      by === you.key
        ? "· it remembers nothing from before"
        : "· you approved it with Touch ID, and it remembers nothing from before",
  }),
  branch: ({ line: { key }, cast }) => ({
    keys: [key],
    text: `${speaker(cast, key).name} branched`,
    meta: "· it keeps what it knew, and an @ still reaches it",
  }),
  move: ({ line: { key }, cast }) => ({
    keys: [key],
    text: `${speaker(cast, key).name} moved to another conversation`,
    meta: "· it keeps its name, and an @ still reaches it",
  }),
  archive: ({ line: { by }, cast, title }) => ({
    keys: agents(by),
    text: by ? `${capital(who(cast, by))} archived ${title}` : `${title} was archived`,
    meta: "· restore it from Archived in the tree",
  }),
  restore: ({ line: { by }, cast, title }) => ({
    keys: agents(by),
    text: by ? `${capital(who(cast, by))} restored ${title}` : `${title} was restored`,
    meta: "· its agents stay offline",
  }),
};

const say = <K extends Kind>(kind: K, options: ChannelViewSayOptions<K>): Said => SAY[kind](options);

const systemOf = (line: SystemLine, { channel, cast }: Context): SystemItem => {
  const { keys, text, meta } = say(line.kind, { line, cast, title: channel.title });
  return {
    kind: "system",
    id: line.id,
    at: line.at,
    act: line.kind,
    who: keys.map((key) => speaker(cast, key)),
    text,
    meta,
  };
};

const contextOf = (channel: Channel, cast: Cast): Context => ({ channel, cast, raised: new Set(channel.raised) });

const firstNewOf = (lines: ChannelLine[], since?: string): string | undefined =>
  since ? lines.find((line) => line.at > since && !(line.kind === "post" && line.by === you.key))?.id : undefined;

const GROUP_MS = 5 * 60_000;

// A raised post draws as an answer card with no header of its own, so it never shares one.
const followsOn = (previous: StreamItem | undefined, post: PostItem): boolean =>
  previous?.kind === "post" &&
  previous.speaker.key === post.speaker.key &&
  previous.raise !== "waiting" &&
  post.raise !== "waiting" &&
  Date.parse(post.at) - Date.parse(previous.at) <= GROUP_MS;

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

const foldTextOf = (lines: SystemItem[]): string => {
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

const foldOf = (lines: SystemItem[]): FoldItem => ({
  kind: "fold",
  id: `fold:${lines[0]?.id ?? ""}`,
  at: lines[0]?.at ?? "",
  until: lines.at(-1)?.at ?? "",
  text: foldTextOf(lines),
  lines,
});

// Who went offline only means something on the day it happened, so older system lines leave the stream and stay in the CLI's history.
const streamOf = ({ channel, cast, since, now = new Date() }: StreamOptions): StreamItem[] => {
  const context = contextOf(channel, cast);
  const shown = channel.lines.filter((line) => line.kind === "post" || When.isToday(line.at, now));
  const first = firstNewOf(shown, since);
  const items: StreamItem[] = [];
  let run: SystemItem[] = [];
  const settle = (): void => {
    items.push(...(run.length > 1 ? [foldOf(run)] : run));
    run = [];
  };
  for (const line of shown) {
    if (line.id === first) {
      settle();
      items.push({ kind: "divider", id: `new:${line.id}`, text: "New" });
    }
    if (line.kind === "post") {
      settle();
      const post = postOf({ post: line, context });
      items.push({ ...post, opensGroup: !followsOn(items.at(-1), post) });
    } else run.push(systemOf(line, context));
  }
  settle();
  return items;
};

export interface ChannelViewPaneOptions {
  channel: Channel;
  cast: Cast;
  root: string;
}

const paneOf = ({ channel, cast, root }: ChannelViewPaneOptions): ChannelItem[] => {
  const context = contextOf(channel, cast);
  const head = headOf(channel, root);
  if (!head) return [];
  const replies = channel.threads[root] ?? [];
  const asked = [head, ...replies].filter((one) => one.reach.boss && !!one.answered);
  const count = replies.length === 1 ? "1 reply" : `${replies.length} replies`;
  const items: ChannelItem[] = [
    postOf({ post: head, context }),
    { kind: "divider", id: `count:${root}`, text: replies.length ? count : "No replies yet" },
  ];
  for (const reply of replies) {
    const answered = reply.by === you.key ? asked.filter((one) => one.answered === reply.at) : [];
    const picked = [...new Set(answered.map((one) => one.by))].filter((key) => reply.reach.notified.includes(key));
    items.push(postOf({ post: reply, context, picked }));
    if (picked.length)
      items.push({
        kind: "system",
        id: `picked:${reply.id}`,
        at: reply.at,
        act: "picked",
        who: picked.map((key) => speaker(cast, key)),
        text: `${namesOf(cast, picked)} picked it up`,
        meta: "· it was waiting on you",
      });
  }
  return items;
};

const rootOf = (channel: Channel, id: string): string | undefined => {
  if (headOf(channel, id)) return id;
  return Object.entries(channel.threads).find(([, replies]) => replies.some((one) => one.id === id))?.[0];
};

const latestOf = (channel: Channel): string | undefined =>
  everyLine(channel)
    .map((one) => one.at)
    .sort()
    .at(-1);

const crewOf = (channel: Channel, cast: Cast): Crew => ({
  speakers: channel.members.map((one) => speaker(cast, one.key)).sort(ChannelCast.byName),
});

const dmsOf = (channel: Channel, cast: Cast): DmItem[] =>
  channel.dms.map(({ pair: [a, b], messages }) => {
    const pair: [Speaker, Speaker] = [speaker(cast, a), speaker(cast, b)];
    const last = messages.at(-1);
    return {
      id: `${a}:${b}`,
      pair,
      names: `${pair[0].name} and ${pair[1].name}`,
      last: Plain.of(last?.text ?? ""),
      at: last?.at ?? "",
      messages: messages.map(({ at, from, text }) => ({ at, from: speaker(cast, from), text })),
    };
  });

const closedOf = (channel: Channel, cast: Cast): string => {
  const archive = channel.lines.findLast((one) => one.kind === "archive");
  const by = archive?.by && archive.by !== you.key ? speaker(cast, archive.by).name : undefined;
  const lead = by ? `${by} archived ${channel.title}, so` : `${channel.title} is archived, so`;
  return `${lead} its channel is read only. Restore brings it back with its history.`;
};

const tabFor = (meta?: TaskMeta): ChannelTab => (meta && !meta.task.project ? "document" : "messages");

const chipOf = ({ task, isArchived }: { task?: ArtifactTask; isArchived: boolean }): string | undefined => {
  if (isArchived) return "Archived";
  if (!task?.project) return "Backlog";
  return Workstreams.neverCloses(task) ? undefined : "Temporary";
};

export const ChannelView = {
  chipOf,
  closedOf,
  crewOf,
  dmsOf,
  firstNewOf,
  latestOf,
  paneOf,
  rootOf,
  streamOf,
  tabFor,
};
