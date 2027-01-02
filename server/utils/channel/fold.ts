import { union } from "es-toolkit";
import type { ChannelLine, ChannelPost, DirectMessage } from "../../../shared/types/channel.ts";
import type { AgentAct, AgentPresence, Moved, Presence } from "../../../shared/types/conversation/status.ts";
import { Emoji } from "../../../shared/utils/emoji.ts";
import { filled } from "../../../shared/utils/filled.ts";
import type { ChannelEntry } from "./store.ts";

type Kind = ChannelEntry["kind"];
type EntryOf<K extends Kind> = Extract<ChannelEntry, { kind: K }>;

interface Owed {
  post: string;
  emoji: string;
}

export interface Folded {
  joined: Map<string, EntryOf<"join">>;
  guests: Set<string>;
  presence: Map<string, AgentPresence>;
  archived: boolean;
  lines: ChannelLine[];
  posts: Map<string, ChannelPost>;
  reads: Map<string, string>;
  dms: Map<string, DirectMessage>;
  dismissed: Set<string>;
  answeredBy: Set<string>;
  told: Set<string>;
  owed: Owed[];
}

const rekeyed = (line: ChannelLine, swap: (key: string) => string): ChannelLine => {
  if (line.kind === "post") return line;
  const said = line.by ? { by: swap(line.by) } : {};
  if ("key" in line) return { ...line, ...said, key: swap(line.key) };
  if ("keys" in line) return { ...line, ...said, keys: line.keys.map(swap) };
  return { ...line, ...said };
};

const rekey = (folded: Folded, { from, to }: Moved): void => {
  const swap = (key: string): string => (key === from ? to : key);
  const move = <T>(map: Map<string, T>, value = map.get(from)): void => {
    map.delete(from);
    if (value) map.set(to, value);
  };
  const joined = folded.joined.get(from);
  move(folded.joined, joined && { ...joined, key: to });
  if (folded.guests.delete(from)) folded.guests.add(to);
  move(folded.presence);
  move(folded.reads);
  for (const post of folded.posts.values()) {
    post.by = swap(post.by);
    post.reach.notified = post.reach.notified.map(swap);
    post.reach.missed = post.reach.missed.map(swap);
    post.reach.repeated = post.reach.repeated.map(swap);
    post.reach.asleep = post.reach.asleep.map(swap);
    post.reach.outside = post.reach.outside.map((one) => ({ ...one, key: swap(one.key) }));
    if (post.reactions) post.reactions = post.reactions.map((one) => ({ ...one, by: one.by.map(swap) }));
  }
  folded.dms = new Map(
    [...folded.dms.values()].map((one): [string, DirectMessage] => {
      const dm = { ...one, from: swap(one.from), to: swap(one.to) };
      return [`${dm.at}|${dm.from}|${dm.to}`, dm];
    }),
  );
  folded.lines = folded.lines.map((line) => rekeyed(line, swap));
};

interface Said {
  id: string;
  at: string;
  by?: string;
}

interface FoldTurnedOptions {
  folded: Folded;
  keys: string[];
  to: Presence;
}

const TURNS: Partial<Record<AgentAct, Presence>> = { offline: "offline", resume: "online" };

const turned = ({ folded, keys, to }: FoldTurnedOptions): string[] => {
  const from: Presence = to === "online" ? "offline" : "online";
  const moved = keys.filter((key) => folded.joined.has(key) && folded.presence.get(key) === from);
  for (const key of moved) folded.presence.set(key, to);
  return moved;
};

interface FoldAnswerOptions {
  folded: Folded;
  thread: string;
  at: string;
}

const answer = ({ folded, thread, at }: FoldAnswerOptions): void => {
  for (const one of folded.posts.values()) {
    const isIn = one.id === thread || one.thread === thread;
    if (!isIn || !one.reach.user) continue;
    folded.answeredBy.delete(one.id);
    if (!one.answered) one.answered = at;
  }
};

interface FoldReactedByOptions {
  post: ChannelPost;
  emoji: string;
  key: string;
}

const said = ({ id, at, by }: Said): Said => ({ id, at, ...filled({ by }) });

const follow = (folded: Folded, entry: EntryOf<"assign" | "branch" | "clear" | "move" | "respawn">): void => {
  const { kind, from, to } = entry;
  if (!folded.joined.has(from)) return;
  rekey(folded, { from, to });
  if (kind === "assign") turned({ folded, keys: [to], to: "online" });
  folded.lines.push({ kind, ...said(entry), key: to });
};

const turn = (folded: Folded, entry: EntryOf<"offline" | "online">): void => {
  const keys = turned({ folded, keys: entry.keys, to: entry.kind });
  const confirmed = entry.kind === "offline" ? entry.confirmed : undefined;
  if (keys.length) folded.lines.push({ kind: entry.kind, ...said(entry), keys, ...filled({ confirmed }) });
};

const file = (folded: Folded, entry: EntryOf<"archive" | "restore">): void => {
  const isArchived = entry.kind === "archive";
  if (folded.archived === isArchived) return;
  folded.archived = isArchived;
  folded.lines.push({ kind: entry.kind, ...said(entry) });
};

const reactedBy = ({ post, emoji, key }: FoldReactedByOptions): boolean =>
  !!post.reactions?.find((one) => one.emoji === emoji)?.by.includes(key);

const stands = (post: ChannelPost): boolean => !!post.reactions?.some((one) => one.by.includes("YOU"));

// Two writers can race a system line in, so one that changes nothing is dropped here.
const STEPS: { [K in Kind]: (folded: Folded, entry: EntryOf<K>) => void } = {
  post: (folded, { id, at, by: author, text, thread, attached, broadcast, finished, options, mentions }) => {
    const post: ChannelPost = {
      kind: "post",
      id,
      at,
      by: author,
      text,
      ...filled({ thread, attached }),
      ...(thread && broadcast ? { broadcast } : {}),
      ...filled({ finished, options }),
      reach: {
        ...(mentions.all ? { all: true } : {}),
        ...(mentions.user ? { user: true } : {}),
        notified: [],
        missed: [],
        repeated: [],
        asleep: [],
        outside: mentions.outside.map((key) => ({ key })),
      },
    };
    if (thread && author === "YOU") answer({ folded, thread, at });
    folded.posts.set(id, post);
    folded.lines.push(post);
  },
  reach: (folded, { post, notified, missed, repeated, asleep }) => {
    const hit = folded.posts.get(post);
    if (!hit) return;
    hit.reach.notified = union(hit.reach.notified, notified);
    hit.reach.missed = union(hit.reach.missed, missed);
    hit.reach.repeated = union(hit.reach.repeated, repeated);
    hit.reach.asleep = union(hit.reach.asleep, asleep);
  },
  join: (folded, entry) => {
    if (folded.joined.has(entry.key)) return;
    folded.joined.set(entry.key, entry);
    folded.presence.set(entry.key, entry.offline ? "offline" : "online");
    folded.lines.push({ kind: "join", ...said(entry), key: entry.key, ...filled({ note: entry.note }) });
  },
  invite: (folded, { kind, offline, ...entry }) => {
    if (folded.joined.has(entry.key)) return;
    folded.joined.set(entry.key, { ...entry, kind: "join" });
    folded.guests.add(entry.key);
    folded.presence.set(entry.key, offline ? "offline" : "online");
    folded.lines.push({ kind, ...said(entry), key: entry.key });
  },
  uninvite: (folded, entry) => {
    if (!folded.guests.delete(entry.key)) return;
    folded.joined.delete(entry.key);
    folded.presence.delete(entry.key);
    folded.lines.push({ kind: "uninvite", ...said(entry), key: entry.key });
  },
  offline: turn,
  online: turn,
  control: (folded, { id, at, by: asker, key, act }) => {
    if (!folded.joined.has(key)) return;
    const to = TURNS[act];
    if (to) turned({ folded, keys: [key], to });
    folded.lines.push({ kind: "control", id, at, by: asker, key, act });
  },
  removed: (folded, { id, at, keys: asked }) => {
    const keys = asked.filter((key) => folded.joined.has(key) && folded.presence.get(key) !== "removed");
    for (const key of keys) folded.presence.set(key, "removed");
    if (keys.length) folded.lines.push({ kind: "removed", id, at, keys });
  },
  leave: (folded, { id, at, keys: asked }) => {
    const keys = asked.filter((key) => folded.joined.delete(key));
    for (const key of keys) folded.presence.delete(key);
    if (keys.length) folded.lines.push({ kind: "leave", id, at, keys });
  },
  assign: follow,
  clear: follow,
  respawn: follow,
  branch: follow,
  move: follow,
  unclear: (folded, { from, to }) => {
    if (!folded.joined.has(from)) return;
    const undone = folded.lines.findLastIndex((one) => one.kind === "clear" && one.key === from);
    if (undone >= 0) folded.lines.splice(undone, 1);
    rekey(folded, { from, to });
  },
  archive: file,
  restore: file,
  read: (folded, { key, upto, post, at }) => {
    folded.reads.set(key, upto);
    const token = post ? folded.posts.get(post)?.reach.outside.find((one) => one.key === key) : undefined;
    if (token && !token.read) token.read = at;
    if (!post) folded.owed = folded.owed.filter((one) => folded.posts.get(one.post)?.by !== key);
  },
  dm: (folded, { at, from, to, text }) => {
    const sent = `${at}|${from}|${to}`;
    if (!folded.dms.has(sent)) folded.dms.set(sent, { at, from, to, text });
  },
  react: (folded, { at, post, by: who, emoji }) => {
    const hit = folded.posts.get(post);
    if (!hit || reactedBy({ post: hit, emoji, key: who })) return;
    const found = hit.reactions?.find((one) => one.emoji === emoji);
    if (found) found.by.push(who);
    else {
      const code = Emoji.codeOf(emoji);
      (hit.reactions ??= []).push({ emoji, ...filled({ code }), by: [who] });
    }
    if (who !== "YOU") return;
    if (hit.reach.user && !hit.answered) {
      hit.answered = at;
      folded.answeredBy.add(post);
    }
    const isSettled = hit.reach.user && (!folded.answeredBy.has(post) || folded.told.has(post));
    if (hit.by !== "YOU" && !isSettled) folded.owed.push({ post, emoji });
  },
  heard: (folded, { post, emoji }) => {
    folded.owed = folded.owed.filter((one) => !(one.post === post && one.emoji === emoji));
  },
  told: (folded, { post }) => void folded.told.add(post),
  withdraw: (folded, { at, post }) => {
    const hit = folded.posts.get(post);
    if (hit) hit.withdrawn = at;
  },
  // Until the note goes nobody has heard, so taking every reaction back puts the raise back.
  unreact: (folded, { post, by: who, emoji }) => {
    const hit = folded.posts.get(post);
    const found = hit?.reactions?.find((one) => one.emoji === emoji);
    if (!hit || !found?.by.includes(who)) return;
    found.by = found.by.filter((one) => one !== who);
    hit.reactions = hit.reactions?.filter((one) => one.by.length);
    if (!hit.reactions?.length) delete hit.reactions;
    if (who !== "YOU") return;
    folded.owed = folded.owed.filter((one) => !(one.post === post && one.emoji === emoji));
    if (!folded.answeredBy.has(post) || folded.told.has(post) || stands(hit)) return;
    delete hit.answered;
    folded.answeredBy.delete(post);
  },
};

interface FoldApplyOptions<K extends Kind> {
  folded: Folded;
  kind: K;
  entry: EntryOf<K>;
}

const apply = <K extends Kind>({ folded, kind, entry }: FoldApplyOptions<K>): void => STEPS[kind](folded, entry);

const fold = (entries: ChannelEntry[], dismissed = new Set<string>()): Folded => {
  const folded: Folded = {
    dismissed,
    joined: new Map(),
    guests: new Set(),
    presence: new Map(),
    archived: false,
    lines: [],
    posts: new Map(),
    reads: new Map(),
    dms: new Map(),
    answeredBy: new Set(),
    told: new Set(),
    owed: [],
  };
  for (const entry of entries) apply({ folded, kind: entry.kind, entry });
  return folded;
};

export const ChannelFold = { fold };
