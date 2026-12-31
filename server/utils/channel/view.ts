import { orderBy } from "es-toolkit";
import type {
  Channel,
  ChannelDm,
  ChannelMember,
  ChannelPost,
  ReactionNote,
  RemovedMember,
} from "../../../shared/types/channel.ts";
import { Emoji } from "../../../shared/utils/emoji.ts";
import { filled } from "../../../shared/utils/filled.ts";
import type { Folded } from "./fold.ts";

export interface ViewInput {
  slug: string;
  title: string;
  folded: Folded;
  members: ChannelMember[];
  removed: RemovedMember[];
}

const reactionsFor = ({ owed, posts }: Folded, key: string): ReactionNote[] =>
  owed.flatMap(({ post, emoji }) => {
    const hit = posts.get(post);
    const code = Emoji.codeOf(emoji);
    return hit?.by === key ? [{ post, emoji, ...filled({ code }), text: hit.text }] : [];
  });

const raisedOf = ({ posts, archived, dismissed }: Folded): string[] =>
  archived
    ? []
    : [...posts.values()]
        .filter((one) => one.reach.user && !one.answered && !one.withdrawn && !dismissed.has(one.id))
        .map((one) => one.id);

// A thread the user wrote in is a talk with them, and what agents tell each other elsewhere is only there to read.
const forUserIn = ({ posts }: Folded): ChannelPost | undefined => {
  const all = [...posts.values()];
  const theirs = new Set(all.filter(({ by }) => by === "YOU").map(({ id, thread }) => thread ?? id));
  return all.findLast(({ by, reach, thread }) => by !== "YOU" && (reach.user || (!!thread && theirs.has(thread))));
};

const dmsOf = ({ dms }: Folded): ChannelDm[] => {
  const pairs = new Map<string, ChannelDm>();
  for (const one of dms.values()) {
    const pair: [string, string] = one.from < one.to ? [one.from, one.to] : [one.to, one.from];
    const dm = pairs.get(pair.join(":")) ?? { pair, messages: [] };
    dm.messages.push(one);
    pairs.set(pair.join(":"), dm);
  }
  return orderBy([...pairs.values()], [({ messages }) => messages.at(-1)?.at ?? ""], ["desc"]);
};

const of = ({ slug, title, folded, members, removed }: ViewInput): Channel => {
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

export const RoomView = { forUserIn, of, raisedOf, reactionsFor };
