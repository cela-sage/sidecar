import type { ArtifactMeta } from "../../../shared/types/artifact.ts";
import type { Channel, ChannelPost } from "../../../shared/types/channel.ts";
import { ChannelCast, type Cast, type Speaker } from "./cast.ts";

export interface PostedRow {
  at: string;
  meta: ArtifactMeta;
  post: string;
  speaker: Speaker;
}

interface PostedInput {
  cast: Cast;
  catalogue: ArtifactMeta[];
  channel: Channel;
}

const MADE: ArtifactMeta["kind"][] = ["page", "plan"];

const postsOf = ({ lines, threads }: Channel): ChannelPost[] =>
  [...lines, ...Object.values(threads).flat()]
    .filter((one): one is ChannelPost => one.kind === "post")
    .toSorted((a, b) => b.at.localeCompare(a.at));

const isNamedIn = (text: string, { path, slug }: ArtifactMeta): boolean =>
  text.includes(path) || text.split("\n").some((line) => line.trim() === slug);

// The list comes from the posts, so a member that was removed takes nothing away, and one that built a page it never posted adds nothing.
const of = ({ cast, catalogue, channel }: PostedInput): PostedRow[] => {
  const posts = postsOf(channel);
  return catalogue
    .filter(({ kind }) => MADE.includes(kind))
    .flatMap((meta): PostedRow[] => {
      const post = posts.find((one) => isNamedIn(one.text, meta));
      return post ? [{ at: post.at, meta, post: post.id, speaker: ChannelCast.speaker(cast, post.by) }] : [];
    })
    .toSorted((a, b) => b.at.localeCompare(a.at));
};

export const ChannelArtifacts = { of };
