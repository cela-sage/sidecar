import type { Channel, ChannelPost } from "~~/shared/types/channel";
import { AttachedFiles } from "../../../shared/utils/attachment/attached.ts";
import { UploadedFiles } from "../../../shared/utils/attachment/uploaded.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { ChannelCast, type Cast, type Speaker } from "./cast.ts";
import { andList, shorten } from "../text/label.ts";

export type Raise = "none" | "waiting" | "answered";

export interface ThreadSummary {
  count: number;
  last?: string;
  peek?: string;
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
  missed?: string;
  thread: ThreadSummary;
  isFinished: boolean;
  isLastReport: boolean;
  isFollowing: boolean;
}

export interface ChannelContext {
  channel: Channel;
  cast: Cast;
  raised: Set<string>;
}

const PEEK_MAX = 120;

const { namesOf, speaker, you } = ChannelCast;

const shownOf = ({ by, text }: ChannelPost): ReturnType<typeof AttachedFiles.mediaOf> =>
  AttachedFiles.mediaOf(text, (path) => by !== you.key || !!UploadedFiles.srcOf(path));

const plainOf = (post: ChannelPost): string => {
  const { text, paths, pages } = shownOf(post);
  return Plain.of(text) || ([...paths, ...pages][0]?.split("/").at(-1) ?? "");
};

const raiseOf = (post: ChannelPost, raised: Set<string>): Raise => {
  if (raised.has(post.id)) return "waiting";
  return post.reach.boss && post.answered ? "answered" : "none";
};

const missedOf = ({ reach }: ChannelPost, cast: Cast): string | undefined => {
  const keys = [...new Set([...reach.missed, ...reach.repeated])];
  return keys.length ? `Did not reach ${namesOf(cast, keys)}` : undefined;
};

const peekOf = (reply: ChannelPost, cast: Cast): string =>
  shorten(`${speaker(cast, reply.by).name}: ${plainOf(reply)}`, PEEK_MAX);

const summaryOf = (post: ChannelPost, { channel, cast, raised }: ChannelContext): ThreadSummary => {
  const replies = channel.threads[post.id] ?? [];
  const last = replies.at(-1);
  return {
    count: replies.length,
    who: [...new Set(replies.map((one) => one.by))]
      .filter((key) => key !== you.key)
      .slice(-3)
      .map((key) => speaker(cast, key)),
    isWaiting: [post, ...replies].some((one) => raised.has(one.id)),
    ...(last ? { last: last.at, peek: peekOf(last, cast) } : {}),
  };
};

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

const of = (post: ChannelPost, context: ChannelContext): PostItem => {
  const { channel, cast, raised } = context;
  const missed = missedOf(post, cast);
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
    thread: summaryOf(post, context),
    isFinished: !!post.finished,
    isLastReport: !!post.finished && lastPostOf(channel, post.by) === post.id,
    isFollowing: false,
    ...(missed ? { missed } : {}),
  };
};

const mine = ({ text, thread }: { text: string; thread?: string }): ChannelPost => {
  const at = new Date().toISOString();
  return {
    kind: "post",
    id: `held:${at}`,
    at,
    by: you.key,
    text,
    reach: { notified: [], missed: [], repeated: [], asleep: [], outside: [] },
    ...(thread ? { thread } : {}),
  };
};

export const ChannelPosted = { mine, of };
