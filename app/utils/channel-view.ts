import type { Channel, ChannelLine, ChannelPost, SystemLine } from "~~/shared/types/channel";
import type { ArtifactTask, Role } from "../../shared/types/task.ts";
import { AttachedFiles } from "../../shared/utils/attached-files.ts";
import { Plain } from "../../shared/utils/plain.ts";
import { UploadedFiles } from "../../shared/utils/uploaded-files.ts";
import { Workstreams } from "../../shared/utils/workstream.ts";
import { ChannelCast, type Cast, type Speaker } from "./channel-cast.ts";
import { andList, isToday, shorten } from "./label.ts";
import type { TaskMeta } from "./tasks.ts";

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
}

export interface SystemItem {
  kind: "system";
  id: string;
  at: string;
  who: Speaker[];
  text: string;
  meta: string;
}

export interface DividerItem {
  kind: "divider";
  id: string;
  text: string;
}

export type ChannelItem = PostItem | SystemItem | DividerItem;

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
  tip: string;
}

export type RoomKind = "team" | "domain" | "other";

export interface MemberRow {
  speaker: Speaker;
  chip?: Role;
}

export interface MemberGroup {
  label: string;
  rows: MemberRow[];
  count?: string;
  countTip?: string;
  note?: string;
}

export interface MemberList {
  total: string;
  groups: MemberGroup[];
}

export interface MembersQuery {
  kind: RoomKind;
  query?: string;
}

export interface StreamOptions {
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

const reachOf = (post: ChannelPost, cast: Cast, picked: string[]): string | undefined => {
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

const lastPostOf = (channel: Channel, by: string): string | undefined =>
  [...channel.lines, ...Object.values(channel.threads).flat()]
    .filter((one): one is ChannelPost => one.kind === "post" && one.by === by)
    .reduce<ChannelPost | undefined>((last, one) => (!last || one.at >= last.at ? one : last), undefined)?.id;

const postOf = (post: ChannelPost, context: Context, picked: string[] = []): PostItem => {
  const { channel, cast, raised } = context;
  const replies = post.thread ? [] : (channel.threads[post.id] ?? []);
  const reach = reachOf(post, cast, picked);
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
    ...(post.answered ? { answered: post.answered } : {}),
    ...(reach ? { reach } : {}),
    ...(replies.length ? { thread: summaryOf(replies, context) } : {}),
    ...(head ? { replyTo: { id: head.id, text: shorten(Plain.of(aboutOf(head)), REPLY_TO_MAX) } } : {}),
  };
};

const who = (cast: Cast, by: string): string => (by === you.key ? "you" : speaker(cast, by).name);
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const agents = (by?: string): string[] => (by && by !== you.key ? [by] : []);

const SAY: { [K in Kind]: (line: SystemOf<K>, cast: Cast, title: string) => Said } = {
  join: ({ key, by, note }, cast) => ({
    keys: [key],
    text: `${speaker(cast, key).name} joined`,
    meta: [...(by ? [`· spawned by ${who(cast, by)}`] : []), ...(note ? [`· ${note}`] : [])].join(" "),
  }),
  invite: ({ key, by }, cast) => ({
    keys: [key],
    text: `${speaker(cast, key).name} joined as a guest`,
    meta: `· invited by ${by ? who(cast, by) : "someone"}, and it keeps its own workstream`,
  }),
  uninvite: ({ key, by }, cast) => ({
    keys: [key],
    text: `${speaker(cast, key).name} left`,
    meta: `· uninvited by ${by ? who(cast, by) : "someone"}, so an @ no longer reaches it`,
  }),
  offline: ({ keys, by }, cast) => ({
    keys,
    text: `${namesOf(cast, keys)} went offline`,
    meta: by ? `· taken offline by ${who(cast, by)}` : "",
  }),
  online: ({ keys, by }, cast) => ({
    keys,
    text: `${namesOf(cast, keys)} ${keys.length === 1 ? "is" : "are"} back online`,
    meta: by ? `· resumed by ${who(cast, by)}` : "",
  }),
  removed: ({ keys }, cast) => ({
    keys,
    text: `${namesOf(cast, keys)} ${keys.length === 1 ? "was" : "were"} removed`,
    meta: "· the posts stay, and an @ no longer reaches them",
  }),
  clear: ({ key, by }, cast) => ({
    keys: [key],
    text: `${capital(by ? who(cast, by) : "someone")} cleared ${speaker(cast, key).name}'s context`,
    meta: "· it remembers nothing from before",
  }),
  branch: ({ key }, cast) => ({
    keys: [key],
    text: `${speaker(cast, key).name} branched`,
    meta: "· it keeps what it knew, and an @ still reaches it",
  }),
  move: ({ key }, cast) => ({
    keys: [key],
    text: `${speaker(cast, key).name} moved to another conversation`,
    meta: "· it keeps its name, and an @ still reaches it",
  }),
  archive: ({ by }, cast, title) => ({
    keys: agents(by),
    text: by ? `${capital(who(cast, by))} archived ${title}` : `${title} was archived`,
    meta: "· restore it from Archived in the tree",
  }),
  restore: ({ by }, cast, title) => ({
    keys: agents(by),
    text: by ? `${capital(who(cast, by))} restored ${title}` : `${title} was restored`,
    meta: "· its agents stay offline",
  }),
};

const say = <K extends Kind>(kind: K, line: SystemOf<K>, cast: Cast, title: string): Said =>
  SAY[kind](line, cast, title);

const systemOf = (line: SystemLine, { channel, cast }: Context): SystemItem => {
  const { keys, text, meta } = say(line.kind, line, cast, channel.title);
  return { kind: "system", id: line.id, at: line.at, who: keys.map((key) => speaker(cast, key)), text, meta };
};

const contextOf = (channel: Channel, cast: Cast): Context => ({ channel, cast, raised: new Set(channel.raised) });

const firstNewOf = (lines: ChannelLine[], since?: string): string | undefined =>
  since ? lines.find((line) => line.at > since && !(line.kind === "post" && line.by === you.key))?.id : undefined;

// Who went offline only means something on the day it happened, so older system lines leave the stream and stay in the CLI's history.
const streamOf = (channel: Channel, cast: Cast, { since, now = new Date() }: StreamOptions = {}): ChannelItem[] => {
  const context = contextOf(channel, cast);
  const shown = channel.lines.filter((line) => line.kind === "post" || isToday(line.at, now));
  const first = firstNewOf(shown, since);
  return shown.flatMap((line): ChannelItem[] => [
    ...(line.id === first ? [{ kind: "divider" as const, id: `new:${line.id}`, text: "New" }] : []),
    line.kind === "post" ? postOf(line, context) : systemOf(line, context),
  ]);
};

const paneOf = (channel: Channel, cast: Cast, root: string): ChannelItem[] => {
  const context = contextOf(channel, cast);
  const head = headOf(channel, root);
  if (!head) return [];
  const replies = channel.threads[root] ?? [];
  const asked = [head, ...replies].filter((one) => one.reach.boss && !!one.answered);
  const count = replies.length === 1 ? "1 reply" : `${replies.length} replies`;
  const items: ChannelItem[] = [
    postOf(head, context),
    { kind: "divider", id: `count:${root}`, text: replies.length ? count : "No replies yet" },
  ];
  for (const reply of replies) {
    const answered = reply.by === you.key ? asked.filter((one) => one.answered === reply.at) : [];
    const picked = [...new Set(answered.map((one) => one.by))].filter((key) => reply.reach.notified.includes(key));
    items.push(postOf(reply, context, picked));
    if (picked.length)
      items.push({
        kind: "system",
        id: `picked:${reply.id}`,
        at: reply.at,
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

const crewOf = (channel: Channel, cast: Cast): Crew => {
  const speakers = channel.members.map((one) => speaker(cast, one.key)).sort(ChannelCast.byName);
  const online = speakers.filter((one) => one.presence === "online").map((one) => one.name);
  const offline = speakers.filter((one) => one.presence === "offline").map((one) => one.name);
  const away = offline.length ? `${andList(offline)} ${offline.length === 1 ? "is" : "are"} offline` : "";
  const tip = [andList(online), away, "An agent joins when it is spawned for the work"].filter(Boolean).join(". ");
  return { speakers, tip };
};

const SEATS: { role: Role; one: string; many: string }[] = [
  { role: "DL", one: "Domain Lead", many: "Domain Leads" },
  { role: "SL", one: "Solution Lead", many: "Solution Leads" },
  { role: "AL", one: "Accountable Lead", many: "Accountable Leads" },
  { role: "IC", one: "Individual Contributors", many: "Individual Contributors" },
  { role: "EA", one: "Assistant", many: "Assistants" },
];
const SOFT_CAP = 3;

const capNote = (over: number, lead?: string): string =>
  `${over === 1 ? "One" : over} over the soft cap. Nothing stops another, the count stays here for ${lead ?? "the Accountable Lead"} and the Domain Lead.`;

const matches = (one: Speaker, query: string): boolean =>
  [one.name, one.work].some((text) => text.toLowerCase().includes(query));

const countOf = (role: Role, kind: RoomKind, count: number): Pick<MemberGroup, "count" | "countTip"> => {
  if (role === "IC" && kind === "team")
    return { count: `${count} of ${SOFT_CAP}`, countTip: `The soft cap is ${SOFT_CAP} per team` };
  return role === "AL" && kind === "domain" ? { count: String(count) } : {};
};

const membersOf = (channel: Channel, cast: Cast, { kind, query = "" }: MembersQuery): MemberList => {
  const asked = query.trim().toLowerCase();
  const all = channel.members.map((one) => ({ one, speaker: speaker(cast, one.key) }));
  const shown = all
    .filter(({ speaker: who }) => !asked || matches(who, asked))
    .toSorted((a, b) => ChannelCast.byName(a.speaker, b.speaker));
  const seated = (role: Role): Speaker[] =>
    shown.filter(({ one }) => !one.guest && one.role === role).map((row) => row.speaker);
  const lead = seated("AL")[0]?.name;
  const groups = SEATS.flatMap(({ role, one, many }): MemberGroup[] => {
    const speakers = seated(role);
    if (!speakers.length) return [];
    const isOver = role === "IC" && kind === "team" && speakers.length > SOFT_CAP && !asked;
    return [
      {
        label: speakers.length > 1 ? many : one,
        rows: speakers.map((who) => ({ speaker: who })),
        ...countOf(role, kind, speakers.length),
        ...(isOver ? { note: capNote(speakers.length - SOFT_CAP, lead) } : {}),
      },
    ];
  });
  const guests = shown.filter(({ one }) => one.guest);
  return {
    total: asked ? `${shown.length} of ${all.length}` : String(all.length),
    groups: [
      ...groups,
      ...(guests.length
        ? [{ label: "Guests", rows: guests.map((row) => ({ speaker: row.speaker, chip: row.one.role })) }]
        : []),
    ],
  };
};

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

const topicOf = ({ title, description }: { title: string; description?: string }): string => description || title;

const chipOf = ({ task, isArchived }: { task?: ArtifactTask; isArchived: boolean }): string | undefined => {
  if (isArchived) return "Archived";
  if (!task?.project) return "Backlog";
  return Workstreams.isPermanent(task) ? undefined : "Temporary";
};

export const ChannelView = {
  chipOf,
  closedOf,
  crewOf,
  dmsOf,
  firstNewOf,
  latestOf,
  membersOf,
  paneOf,
  rootOf,
  streamOf,
  tabFor,
  topicOf,
};
