import type {
  Channel,
  ChannelDm,
  ChannelLine,
  ChannelMember,
  ChannelPost,
  DirectMessage,
  ReactionNote,
  RemovedMember,
} from "../../../shared/types/channel.ts";
import type { AgentAct, AgentPresence, Moved, Presence } from "../../../shared/types/conversation/status.ts";
import { Emoji } from "../../../shared/utils/emoji.ts";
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

export interface ViewInput {
  slug: string;
  title: string;
  folded: Folded;
  members: ChannelMember[];
  removed: RemovedMember[];
}

const by = (said?: string): { by?: string } => (said ? { by: said } : {});

export interface FoldTurnedOptions {
  folded: Folded;
  keys: string[];
  from: Presence;
  to: Presence;
}

const TURNS: Partial<Record<AgentAct, Pick<FoldTurnedOptions, "from" | "to">>> = {
  offline: { from: "online", to: "offline" },
  resume: { from: "offline", to: "online" },
};

const turned = ({ folded, keys, from, to }: FoldTurnedOptions): string[] => {
  const moved = keys.filter((key) => folded.joined.has(key) && folded.presence.get(key) === from);
  for (const key of moved) folded.presence.set(key, to);
  return moved;
};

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

export interface FoldAnswerOptions {
  folded: Folded;
  thread: string;
  at: string;
}

const answer = ({ folded, thread, at }: FoldAnswerOptions): void => {
  for (const one of folded.posts.values()) {
    const isIn = one.id === thread || one.thread === thread;
    if (!isIn || !one.reach.boss) continue;
    folded.answeredBy.delete(one.id);
    if (!one.answered) one.answered = at;
  }
};

export interface FoldReactedByOptions {
  post: ChannelPost;
  emoji: string;
  key: string;
}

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
      ...(thread ? { thread } : {}),
      ...(attached ? { attached } : {}),
      ...(thread && broadcast ? { broadcast } : {}),
      ...(finished ? { finished } : {}),
      ...(options ? { options } : {}),
      reach: {
        ...(mentions.all ? { all: true } : {}),
        ...(mentions.boss ? { boss: true } : {}),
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
    hit.reach.notified = [...new Set([...hit.reach.notified, ...notified])];
    hit.reach.missed = [...new Set([...hit.reach.missed, ...missed])];
    hit.reach.repeated = [...new Set([...hit.reach.repeated, ...repeated])];
    hit.reach.asleep = [...new Set([...hit.reach.asleep, ...asleep])];
  },
  join: (folded, entry) => {
    if (folded.joined.has(entry.key)) return;
    folded.joined.set(entry.key, entry);
    folded.presence.set(entry.key, entry.offline ? "offline" : "online");
    folded.lines.push({
      kind: "join",
      id: entry.id,
      at: entry.at,
      key: entry.key,
      ...by(entry.by),
      ...(entry.note ? { note: entry.note } : {}),
    });
  },
  invite: (folded, { kind, offline, ...entry }) => {
    if (folded.joined.has(entry.key)) return;
    folded.joined.set(entry.key, { ...entry, kind: "join" });
    folded.guests.add(entry.key);
    folded.presence.set(entry.key, offline ? "offline" : "online");
    folded.lines.push({ kind, id: entry.id, at: entry.at, key: entry.key, ...by(entry.by) });
  },
  uninvite: (folded, entry) => {
    if (!folded.guests.delete(entry.key)) return;
    folded.joined.delete(entry.key);
    folded.presence.delete(entry.key);
    folded.lines.push({ kind: "uninvite", id: entry.id, at: entry.at, key: entry.key, ...by(entry.by) });
  },
  offline: (folded, entry) => {
    const keys = turned({ folded, keys: entry.keys, from: "online", to: "offline" });
    if (keys.length)
      folded.lines.push({
        kind: "offline",
        id: entry.id,
        at: entry.at,
        keys,
        ...(entry.confirmed ? { confirmed: entry.confirmed } : {}),
        ...by(entry.by),
      });
  },
  online: (folded, entry) => {
    const keys = turned({ folded, keys: entry.keys, from: "offline", to: "online" });
    if (keys.length) folded.lines.push({ kind: "online", id: entry.id, at: entry.at, keys, ...by(entry.by) });
  },
  control: (folded, { id, at, by: asker, key, act }) => {
    if (!folded.joined.has(key)) return;
    const turn = TURNS[act];
    if (turn) turned({ folded, keys: [key], ...turn });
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
  clear: (folded, { from, to, ...entry }) => {
    if (!folded.joined.has(from)) return;
    rekey(folded, { from, to });
    folded.lines.push({ kind: "clear", id: entry.id, at: entry.at, key: to, ...by(entry.by) });
  },
  respawn: (folded, { from, to, ...entry }) => {
    if (!folded.joined.has(from)) return;
    rekey(folded, { from, to });
    folded.lines.push({ kind: "respawn", id: entry.id, at: entry.at, key: to, ...by(entry.by) });
  },
  branch: (folded, { id, at, from, to }) => {
    if (!folded.joined.has(from)) return;
    rekey(folded, { from, to });
    folded.lines.push({ kind: "branch", id, at, key: to });
  },
  move: (folded, { id, at, from, to }) => {
    if (!folded.joined.has(from)) return;
    rekey(folded, { from, to });
    folded.lines.push({ kind: "move", id, at, key: to });
  },
  unclear: (folded, { from, to }) => {
    if (!folded.joined.has(from)) return;
    const undone = folded.lines.findLastIndex((one) => one.kind === "clear" && one.key === from);
    if (undone >= 0) folded.lines.splice(undone, 1);
    rekey(folded, { from, to });
  },
  archive: (folded, entry) => {
    if (folded.archived) return;
    folded.archived = true;
    folded.lines.push({ kind: "archive", id: entry.id, at: entry.at, ...by(entry.by) });
  },
  restore: (folded, entry) => {
    if (!folded.archived) return;
    folded.archived = false;
    folded.lines.push({ kind: "restore", id: entry.id, at: entry.at, ...by(entry.by) });
  },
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
      (hit.reactions ??= []).push({ emoji, ...(code ? { code } : {}), by: [who] });
    }
    if (who !== "YOU") return;
    if (hit.reach.boss && !hit.answered) {
      hit.answered = at;
      folded.answeredBy.add(post);
    }
    const isSettled = hit.reach.boss && (!folded.answeredBy.has(post) || folded.told.has(post));
    if (hit.by !== "YOU" && !isSettled) folded.owed.push({ post, emoji });
  },
  heard: (folded, { post, emoji }) => {
    folded.owed = folded.owed.filter((one) => !(one.post === post && one.emoji === emoji));
  },
  told: (folded, { post }) => {
    folded.told.add(post);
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

export interface FoldApplyOptions<K extends Kind> {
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

const reactionsFor = ({ owed, posts }: Folded, key: string): ReactionNote[] =>
  owed.flatMap(({ post, emoji }) => {
    const hit = posts.get(post);
    const code = Emoji.codeOf(emoji);
    return hit?.by === key ? [{ post, emoji, ...(code ? { code } : {}), text: hit.text }] : [];
  });

const raisedOf = ({ posts, archived, dismissed }: Folded): string[] =>
  archived
    ? []
    : [...posts.values()]
        .filter((one) => one.reach.boss && !one.answered && !dismissed.has(one.id))
        .map((one) => one.id);

const dmsOf = ({ dms }: Folded): ChannelDm[] => {
  const pairs = new Map<string, ChannelDm>();
  for (const one of dms.values()) {
    const pair: [string, string] = one.from < one.to ? [one.from, one.to] : [one.to, one.from];
    const dm = pairs.get(pair.join(":")) ?? { pair, messages: [] };
    dm.messages.push(one);
    pairs.set(pair.join(":"), dm);
  }
  return [...pairs.values()].sort((x, y) => (y.messages.at(-1)?.at ?? "").localeCompare(x.messages.at(-1)?.at ?? ""));
};

const view = ({ slug, title, folded, members, removed }: ViewInput): Channel => {
  const threads: Record<string, ChannelPost[]> = {};
  for (const one of folded.lines) {
    if (one.kind === "post" && one.thread) (threads[one.thread] ??= []).push(one);
  }
  return {
    slug,
    title,
    archived: folded.archived,
    raised: raisedOf(folded),
    members,
    removed,
    lines: folded.lines.filter((one) => one.kind !== "post" || !one.thread || one.broadcast),
    threads,
    dms: dmsOf(folded),
  };
};

export const ChannelFold = { fold, raisedOf, reactionsFor, view };
