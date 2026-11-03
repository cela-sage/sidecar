import type { ArtifactMeta } from "../../shared/types/artifact.ts";
import type { Channel, ChannelPost } from "../../shared/types/channel.ts";
import type { LiveSession } from "../../shared/types/session.ts";
import { Artifacts } from "./artifacts.ts";
import { ChannelCast, type Cast, type Speaker } from "./channel-cast.ts";

export interface BuiltRow {
  kind: "Page" | "Plan";
  meta: ArtifactMeta;
  post?: string;
}

export interface BuiltSection {
  rows: BuiltRow[];
  speaker: Speaker;
}

export interface Built {
  posted: number;
  sections: BuiltSection[];
  total: number;
}

interface BuiltInput {
  cast: Cast;
  catalogue: ArtifactMeta[];
  channel: Channel;
  sessions: LiveSession[];
}

const KINDS: Partial<Record<ArtifactMeta["kind"], BuiltRow["kind"]>> = { page: "Page", plan: "Plan" };

const stampOf = ({ updated }: ArtifactMeta): number => Date.parse(updated ?? "") || 0;

const postsOf = ({ lines, threads }: Channel): ChannelPost[] =>
  [...lines, ...Object.values(threads).flat()]
    .filter((one): one is ChannelPost => one.kind === "post")
    .toSorted((a, b) => b.at.localeCompare(a.at));

const isNamedIn = (text: string, { path, slug }: ArtifactMeta): boolean =>
  text.includes(path) || text.split("\n").some((line) => line.trim() === slug);

// Artifacts live in the conversation's own list, which a removed conversation takes with it, so only a member still in the sessions lists.
const of = ({ cast, catalogue, channel, sessions }: BuiltInput): Built => {
  const posts = postsOf(channel);
  const sections = channel.members.flatMap((member): BuiltSection[] => {
    const session = sessions.find((one) => one.key === member.key);
    const rows = Artifacts.listedBy({ catalogue, session })
      .sort((a, b) => stampOf(b) - stampOf(a))
      .flatMap((meta): BuiltRow[] => {
        const kind = KINDS[meta.kind];
        const post = posts.find((one) => isNamedIn(one.text, meta))?.id;
        return kind ? [{ kind, meta, ...(post ? { post } : {}) }] : [];
      });
    return rows.length ? [{ rows, speaker: ChannelCast.speaker(cast, member.key) }] : [];
  });
  const rows = sections.flatMap((one) => one.rows);
  return { posted: rows.filter((one) => one.post).length, sections, total: rows.length };
};

export const ChannelArtifacts = { of };
