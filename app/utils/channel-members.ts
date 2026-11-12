import type { ArtifactMeta } from "~~/shared/types/artifact";
import type { Channel } from "~~/shared/types/channel";
import type { Role } from "../../shared/types/task.ts";
import { Titles } from "../../shared/utils/titles.ts";
import { Workstreams } from "../../shared/utils/workstream.ts";
import { ChannelCast, type Cast, type Speaker } from "./channel-cast.ts";
import { Tasks } from "./tasks.ts";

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

export interface ChipAsk {
  role?: Role;
  isGuest: boolean;
}

export interface MemberChip {
  role: Role;
  isGuest: boolean;
}

export interface MembersQuery {
  channel: Channel;
  cast: Cast;
  kind: RoomKind;
  query?: string;
}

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

export interface ChannelMembersCountOptions {
  role: Role;
  kind: RoomKind;
  count: number;
}

const countOf = ({ role, kind, count }: ChannelMembersCountOptions): Pick<MemberGroup, "count" | "countTip"> => {
  if (role === "IC" && kind === "team")
    return { count: `${count} of ${SOFT_CAP}`, countTip: `The soft cap is ${SOFT_CAP} per team` };
  return role === "AL" && kind === "domain" ? { count: String(count) } : {};
};

const of = ({ channel, cast, kind, query = "" }: MembersQuery): MemberList => {
  const asked = query.trim().toLowerCase();
  const all = channel.members.map((one) => ({ one, speaker: ChannelCast.speaker(cast, one.key) }));
  const shown = all
    .filter(({ speaker }) => !asked || matches(speaker, asked))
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
        rows: speakers.map((speaker) => ({ speaker })),
        ...countOf({ role, kind, count: speakers.length }),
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

const chipOf = ({ role, isGuest }: ChipAsk): MemberChip | undefined => {
  const tag = Titles.tagOf(role);
  return tag ? { role: tag, isGuest } : undefined;
};

const kindOf = (catalogue: ArtifactMeta[], slug?: string): RoomKind => {
  const meta = Tasks.withDomains(catalogue).find((one) => one.slug === slug);
  if (!meta) return "other";
  if (Workstreams.isDomain(meta.task)) return "domain";
  return Workstreams.isTeam(meta.task) ? "team" : "other";
};

export const ChannelMembers = { chipOf, kindOf, of };
