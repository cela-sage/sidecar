import type { ArtifactMeta } from "../../shared/types/artifact.ts";
import type { Channel, ChannelPost } from "../../shared/types/channel.ts";
import { ChannelCast, type Cast, type Speaker } from "./channel-cast.ts";

export interface PostedRow {
  at: string;
  meta: ArtifactMeta;
  post: string;
  speaker: Speaker;
}

interface PostedSection {
  rows: PostedRow[];
  title: "Pages" | "Plans";
}

interface Posted {
  sections: PostedSection[];
  total: number;
}

interface PostedInput {
  cast: Cast;
  catalogue: ArtifactMeta[];
  channel: Channel;
}

const SECTIONS = [
  { kind: "page", title: "Pages" },
  { kind: "plan", title: "Plans" },
] as const;

const postsOf = ({ lines, threads }: Channel): ChannelPost[] =>
  [...lines, ...Object.values(threads).flat()]
    .filter((one): one is ChannelPost => one.kind === "post")
    .toSorted((a, b) => b.at.localeCompare(a.at));

const isNamedIn = (text: string, { path, slug }: ArtifactMeta): boolean =>
  text.includes(path) || text.split("\n").some((line) => line.trim() === slug);

// The list comes from the posts, so a member that was removed takes nothing away, and one that built a page it never posted adds nothing.
const of = ({ cast, catalogue, channel }: PostedInput): Posted => {
  const posts = postsOf(channel);
  const sections = SECTIONS.flatMap(({ kind, title }): PostedSection[] => {
    const rows = catalogue
      .filter((meta) => meta.kind === kind)
      .flatMap((meta): PostedRow[] => {
        const post = posts.find((one) => isNamedIn(one.text, meta));
        return post ? [{ at: post.at, meta, post: post.id, speaker: ChannelCast.speaker(cast, post.by) }] : [];
      })
      .toSorted((a, b) => b.at.localeCompare(a.at));
    return rows.length ? [{ rows, title }] : [];
  });
  let total = 0;
  for (const one of sections) total += one.rows.length;
  return { sections, total };
};

export const ChannelArtifacts = { of };
