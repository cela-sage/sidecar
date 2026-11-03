import type { ArtifactMeta } from "../../shared/types/artifact.ts";
import type { Channel } from "../../shared/types/channel.ts";
import type { LiveSession } from "../../shared/types/session.ts";
import { Artifacts } from "./artifacts.ts";
import { ChannelCast, type Cast, type Speaker } from "./channel-cast.ts";

export interface BuiltRow {
  isPosted: boolean;
  kind: "Page" | "Plan";
  meta: ArtifactMeta;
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

const textsOf = ({ lines, threads }: Channel): string[] =>
  [...lines, ...Object.values(threads).flat()].flatMap((one) => (one.kind === "post" ? [one.text] : []));

const isNamedIn = (text: string, { path, slug }: ArtifactMeta): boolean =>
  text.includes(path) || text.split("\n").some((line) => line.trim() === slug);

// Artifacts live in the conversation's own list, which a removed conversation takes with it, so only a member still in the sessions lists.
const of = ({ cast, catalogue, channel, sessions }: BuiltInput): Built => {
  const texts = textsOf(channel);
  const sections = channel.members.flatMap((member): BuiltSection[] => {
    const session = sessions.find((one) => one.key === member.key);
    const rows = Artifacts.listedBy({ catalogue, session })
      .sort((a, b) => stampOf(b) - stampOf(a))
      .flatMap((meta): BuiltRow[] => {
        const kind = KINDS[meta.kind];
        return kind ? [{ isPosted: texts.some((text) => isNamedIn(text, meta)), kind, meta }] : [];
      });
    return rows.length ? [{ rows, speaker: ChannelCast.speaker(cast, member.key) }] : [];
  });
  const rows = sections.flatMap((one) => one.rows);
  return { posted: rows.filter((one) => one.isPosted).length, sections, total: rows.length };
};

export const ChannelArtifacts = { of };
