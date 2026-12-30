import { uniq } from "es-toolkit";
import type { ChannelMember } from "~~/shared/types/channel";
import type {
  SearchAnswer,
  AgentResult,
  ChannelResult,
  DecisionResult,
  DmResult,
  ThreadResult,
} from "~~/shared/types/search";
import type { LiveSession } from "~~/shared/types/conversation/status";
import type { ArtifactMeta } from "~~/shared/types/artifact";
import type { Place } from "~~/shared/types/place";

export type RecentPlace = Extract<Place, { kind: "conversation" | "channel" }>;

export type SearchKind = "all" | "agents" | "channels" | "decisions" | "threads";

export interface Chip {
  key: "in" | "from";
  value: string;
}

export interface Offer {
  key: Chip["key"];
  typed: string;
}

interface Base {
  id: string;
  selectable: boolean;
}

export type SearchRow =
  | (Base & { type: "head"; label: string; count: string })
  | (Base & { type: "hint"; token: string; note: string })
  | (Base & { type: "more"; label: string; kind: SearchKind })
  | (Base & { type: "place"; place: RecentPlace })
  | (Base & { type: "offer"; chip: Chip; label: string; note: string; isYou?: boolean; key?: string })
  | (Base & { type: "agent"; result: AgentResult })
  | (Base & { type: "channel"; result: ChannelResult })
  | (Base & { type: "decision"; result: DecisionResult })
  | (Base & { type: "thread"; result: ThreadResult | DmResult });

export interface RowsInput {
  offer?: Offer;
  isTyped: boolean;
  chips: Chip[];
  kind: SearchKind;
  answer?: SearchAnswer;
  recent: Place[];
  sessions: LiveSession[];
  catalogue: ArtifactMeta[];
  here?: string;
  members: ChannelMember[];
  roomSlug?: string;
}

const OFFER = /(^|\s)(in|from):[#@]?(\S*)$/i;
const CAPS = { agents: 3, channels: 3, decisions: 3, threads: 4 };
const NARROWED: ReadonlySet<SearchKind> = new Set(["decisions", "threads"]);
const RECENT_MAX = 4;

const offerOf = (text: string): Offer | undefined => {
  const hit = OFFER.exec(text);
  if (!hit) return undefined;
  return { key: hit[2]?.toLowerCase() === "from" ? "from" : "in", typed: hit[3] ?? "" };
};

const withoutOffer = (text: string): string => text.replace(OFFER, "$1").trimEnd();

const pairOf = (dm: DmResult): string => (dm.by < dm.to ? `${dm.by}:${dm.to}` : `${dm.to}:${dm.by}`);

const slugOf = (result: ThreadResult | DmResult, here?: string): string => {
  if (result.kind === "thread") return result.slug;
  return here && result.slugs.includes(here) ? here : (result.slugs[0] ?? "");
};

const head = (label: string, count: number | string = ""): SearchRow => ({
  type: "head",
  id: `head:${label}`,
  label,
  count: String(count),
  selectable: false,
});

const hint = (token: string, note: string): SearchRow => ({
  type: "hint",
  id: `hint:${token}`,
  token,
  note,
  selectable: false,
});

const more = (label: string, kind: SearchKind): SearchRow => ({
  type: "more",
  id: `more:${label}`,
  label,
  kind,
  selectable: false,
});

const contains = (text: string, typed: string): boolean => text.toLowerCase().includes(typed.toLowerCase());

const channelOffers = ({ catalogue, here }: RowsInput, typed: string): SearchRow[] => {
  const tasks = Tasks.withDomains(catalogue).filter(
    (one) => !Workstreams.isTicket(one.task) && contains(one.slug, typed),
  );
  const ordered = [...tasks.filter((one) => one.slug === here), ...tasks.filter((one) => one.slug !== here)];
  return [
    head("Search in", ordered.length),
    ...ordered.map((one): SearchRow => ({
      type: "offer",
      id: `offer:in:${one.slug}`,
      chip: { key: "in", value: one.slug },
      label: `#${one.slug}`,
      note: one.slug === here ? "This channel" : (one.title ?? ""),
      selectable: true,
    })),
  ];
};

const fromOffers = ({ members, sessions, chips, roomSlug }: RowsInput, typed: string): SearchRow[] => {
  const narrowed = chips.find((one) => one.key === "in")?.value;
  const inRoom = !narrowed || narrowed === roomSlug ? members : [];
  const asked: Pick<LiveSession, "agent">[] = inRoom.length ? inRoom : sessions;
  const named = uniq(asked.flatMap(({ agent }) => agent?.name || [])).filter((one) => contains(one, typed));
  const you = contains("you", typed)
    ? [
        {
          type: "offer",
          id: "offer:from:you",
          chip: { key: "from", value: "you" },
          label: "You",
          note: "what you wrote",
          isYou: true,
          selectable: true,
        } satisfies SearchRow,
      ]
    : [];
  return [
    head("From", you.length + named.length),
    ...you,
    ...named.map((name): SearchRow => ({
      type: "offer",
      id: `offer:from:${name}`,
      chip: { key: "from", value: name },
      label: name,
      note: "",
      selectable: true,
    })),
  ];
};

const recentRows = ({ recent, here }: RowsInput): SearchRow[] => {
  const places = recent
    .flatMap((place): RecentPlace[] => (place.kind === "conversation" || place.kind === "channel" ? [place] : []))
    .slice(0, RECENT_MAX);
  return [
    ...(places.length ? [head("Recent")] : []),
    ...places.map((place): SearchRow => ({
      type: "place",
      id: `place:${place.kind === "channel" ? place.slug : place.key}`,
      place,
      selectable: true,
    })),
    head("Narrow it"),
    ...(here ? [hint(`in:#${here}`, "This channel")] : []),
    hint("in:#channel", "One channel"),
    hint("from:@name", "One agent, or you"),
  ];
};

export interface SearchRowsForOptions<T extends { kind: string }> {
  group: { total: number; rows: T[] };
  label: string;
  noun: string;
  groupKind: Exclude<SearchKind, "all">;
  toRow: (one: T, at: number) => SearchRow;
}

const resultRows = ({ answer, chips, kind }: RowsInput): SearchRow[] => {
  if (!answer) return [];
  const narrowed = !!chips.length;
  const wants = (one: SearchKind): boolean => kind === "all" || kind === one;
  const out: SearchRow[] = [];
  const rowsFor = <T extends { kind: string }>({
    group,
    label,
    noun,
    groupKind,
    toRow,
  }: SearchRowsForOptions<T>): void => {
    if (!wants(groupKind) || !group.total || (narrowed && !NARROWED.has(groupKind))) return;
    out.push(head(label, group.total));
    const cap = kind === "all" && !narrowed ? CAPS[groupKind] : group.rows.length;
    for (const [at, one] of group.rows.slice(0, cap).entries()) out.push(toRow(one, at));
    const left = group.total - cap;
    if (left > 0) out.push(more(plural(left, `more ${noun}`), groupKind));
  };
  const agentsLabel = answer.agents.rows[0]?.knows ? "Who knows" : "Agents";
  rowsFor({
    group: answer.agents,
    label: agentsLabel,
    noun: "agent",
    groupKind: "agents",
    toRow: (result) => ({ type: "agent", id: `a:${result.key}`, result, selectable: true }),
  });
  rowsFor({
    group: answer.channels,
    label: "Channels",
    noun: "channel",
    groupKind: "channels",
    toRow: (result) => ({ type: "channel", id: `c:${result.slug}`, result, selectable: true }),
  });
  rowsFor({
    group: answer.decisions,
    label: "Decisions",
    noun: "decision",
    groupKind: "decisions",
    toRow: (result) => ({ type: "decision", id: result.id, result, selectable: true }),
  });
  if (kind === "decisions" && !answer.decisions.total && answer.closest.length)
    out.push(
      head("Closest, may not fit", answer.closest.length),
      ...answer.closest.map((result): SearchRow => ({ type: "decision", id: result.id, result, selectable: true })),
    );
  rowsFor({
    group: answer.threads,
    label: "Threads",
    noun: "thread",
    groupKind: "threads",
    toRow: (result) => ({ type: "thread", id: `t:${result.id}`, result, selectable: true }),
  });
  return out;
};

const of = (input: RowsInput): SearchRow[] => {
  if (input.offer) {
    const { key, typed } = input.offer;
    return key === "in" ? channelOffers(input, typed) : fromOffers(input, typed);
  }
  if (!input.isTyped && !input.chips.length) return recentRows(input);
  return resultRows(input);
};

export const SearchRows = { of, offerOf, pairOf, slugOf, withoutOffer };
