import { union, uniq } from "es-toolkit";
import type { ReactionItem } from "~/types/reaction";
import type { Channel, ChannelPost } from "~~/shared/types/channel";
import type { MessageAttachment } from "~~/shared/types/conversation/turn/message";
import { AttachedFiles } from "../../../shared/utils/attachment/attached.ts";
import { UploadedFiles } from "../../../shared/utils/attachment/uploaded.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { andList, shorten } from "../../../shared/utils/text.ts";
import { Bubbles } from "../conversation/bubbles.ts";
import { ChannelCast, type Cast, type Speaker } from "./cast.ts";
import { ChannelRaise, type RaiseAnswer } from "./raise.ts";

export type Raise = "none" | "waiting" | "answered";

export interface ThreadSummary {
  /** The post its thread hangs on, itself unless it is a reply. */
  root: string;
  count: number;
  last?: string;
  peek?: string;
  who: Speaker[];
  isWaiting: boolean;
}

export interface PostItem {
  kind: "post";
  id: string;
  at: string;
  speaker: Speaker;
  text: string;
  pictures: string[];
  pages: string[];
  /** What a little Chief of Staff sent beside its words. */
  attached: MessageAttachment[];
  raise: Raise;
  /** What can be pressed to answer it while it waits on you. */
  answers: RaiseAnswer[];
  reactions: ReactionItem[];
  missed?: string;
  thread: ThreadSummary;
  /** How many of its blocks show before the rest is asked for. */
  shown?: number;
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

// Its answers stand under it, so a raise reads from the first word after the call.
const CALL = /^\s*@boss[\s,:]+/iu;

const shownOf = ({ by, reach, text }: ChannelPost): ReturnType<typeof AttachedFiles.mediaOf> =>
  AttachedFiles.mediaOf(
    reach.boss ? text.replace(CALL, "") : text,
    (path) => by !== you.key || !!UploadedFiles.srcOf(path),
  );

const plainOf = (post: ChannelPost): string => {
  const { text, paths, pages } = shownOf(post);
  const files = (post.attached ?? []).flatMap((one) => (one.kind === "file" ? [one.path] : []));
  return Plain.of(text) || ([...paths, ...pages, ...files][0]?.split("/").at(-1) ?? "");
};

const raiseOf = (post: ChannelPost, raised: Set<string>): Raise => {
  if (raised.has(post.id)) return "waiting";
  return post.reach.boss && post.answered ? "answered" : "none";
};

const missedOf = ({ reach }: ChannelPost, cast: Cast): string | undefined => {
  const keys = union(reach.missed, reach.repeated);
  return keys.length ? `Did not reach ${namesOf(cast, keys)}` : undefined;
};

const peekOf = (reply: ChannelPost, cast: Cast): string =>
  shorten(`${speaker(cast, reply.by).name}: ${plainOf(reply)}`, PEEK_MAX);

const summaryOf = (post: ChannelPost, { channel, cast, raised }: ChannelContext): ThreadSummary => {
  const replies = channel.threads[post.id] ?? [];
  const last = replies.at(-1);
  return {
    root: post.thread ?? post.id,
    count: replies.length,
    who: uniq(replies.map((one) => one.by))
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

// What waits on an answer is read whole, since the question can come last.
const of = (post: ChannelPost, context: ChannelContext): PostItem => {
  const { channel, cast, raised } = context;
  const missed = missedOf(post, cast);
  const { text, paths, pages } = shownOf(post);
  const raise = raiseOf(post, raised);
  const { name } = speaker(cast, post.by);
  const start = raise === "waiting" ? undefined : Bubbles.startOf(text);
  return {
    kind: "post",
    id: post.id,
    at: post.at,
    speaker: speaker(cast, post.by),
    text,
    pictures: paths,
    pages,
    attached: post.attached ?? [],
    raise,
    answers: raise === "waiting" ? ChannelRaise.answers({ name, options: post.options, text }) : [],
    reactions: reactionsOf(post, cast),
    thread: summaryOf(post, context),
    isFinished: !!post.finished,
    isLastReport: !!post.finished && lastPostOf(channel, post.by) === post.id,
    isFollowing: false,
    ...(missed ? { missed } : {}),
    ...(start ? { shown: start } : {}),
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
