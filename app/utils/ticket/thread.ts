import type { Speaker } from "~/utils/channel/cast";
import type { NoteItem } from "~/utils/channel/event";
import type { TaskMeta } from "~/utils/workstream/look";
import type { TicketAttachment, TicketChatTurn, TicketComment } from "~~/shared/types/ticket";
import type { HistoryEntry, HistoryKind } from "~~/shared/types/workstream/history";
import type { TaskState, Tester } from "~~/shared/types/workstream/state";
import { When } from "../../../shared/utils/when.ts";

export interface TicketSaid {
  kind: "said";
  id: string;
  at: string;
  speaker: Speaker;
  text: string;
  attachments: TicketAttachment[];
  /** What can be pressed to answer it. */
  options: string[];
  /** The ask on the ticket that these words put to you. */
  asks?: string;
  hasAbove: boolean;
  hasBelow: boolean;
  /** Said by someone else than who has the ticket, so their name goes first. */
  isNamed: boolean;
  /** An agent has read it, which its answer shows. */
  isRead: boolean;
}

export type TicketItem = NoteItem | TicketSaid;

export interface TicketTold {
  chat: TicketChatTurn[];
  comments: TicketComment[];
  entries: HistoryEntry[];
  isWriting: boolean;
  meta: TaskMeta;
  /** Whom the ticket is with, who also writes its page. */
  owner: Speaker;
  placeOf: (slug: string) => string;
  speakerOf: (said: Pick<TicketComment, "from" | "key" | "who">) => Speaker;
}

interface Dated {
  at: string;
  item: TicketItem;
}

type EntryOf<K extends HistoryKind> = Extract<HistoryEntry, { kind: K }>;

const QUIET_MS = 60 * 60_000;
const TIME = "time:";

const TESTED: Record<Tester, string> = { pr: "Merged", qa: "passed it", you: "signed it off" };

const said = (given: Pick<TicketSaid, "at" | "id" | "speaker" | "text"> & Partial<TicketSaid>): Dated => ({
  at: given.at,
  item: {
    attachments: [],
    hasAbove: false,
    hasBelow: false,
    isNamed: false,
    isRead: false,
    kind: "said",
    options: [],
    ...given,
  },
});

const noted = ({ at, text, tip }: { at: string; text: string; tip?: string }): Dated => ({
  at,
  item: { kind: "note", id: `note:${at}:${text}`, text, ...filled({ tip }) },
});

const MOVED: Partial<Record<TaskState, (who: string, on: string) => string>> = {
  archived: (who) => `${who} signed it off`,
  backlog: (who) => `${who} put it back in Next`,
  blocked: (who) => `${who} is stuck`,
  finished: (who) => `${who} finished it`,
  review: (who) => `${who} handed it in`,
  running: (who) => `${who} started on it`,
  todo: () => "Ready to start",
  waiting: (who, on) => `${who} is waiting on ${on === "user" ? "you" : on}`,
};

// Whoever moves a ticket and says why has said it, so those are their words in the chat.
const stateOf = ({ at, from, move, on, reason, who }: EntryOf<"state">, { speakerOf }: TicketTold): Dated[] => {
  const speaker = speakerOf({ from, who });
  if (reason && speaker.kind !== "you") return [said({ at, id: `state:${at}`, speaker, text: reason })];
  const text = MOVED[move.now]?.(speaker.name, on ?? "user");
  return text ? [noted({ at, text, tip: reason })] : [];
};

const reviewOf = ({ at, from, note, step, verdict, who }: EntryOf<"review">, { speakerOf }: TicketTold): Dated[] => {
  const speaker = speakerOf({ from, who });
  if (verdict === "back") return [said({ at, id: `back:${at}`, speaker, text: note ?? "" })];
  const text = step === "pr" ? TESTED.pr : `${speaker.name} ${TESTED[step]}`;
  return [noted({ at, text, tip: note })];
};

const askOf = ({ at, from, options, text, thread, who }: EntryOf<"ask">, { speakerOf }: TicketTold): Dated =>
  said({ asks: thread, at, id: `ask:${thread}`, options, speaker: speakerOf({ from, who }), text });

const entryOf = (entry: HistoryEntry, told: TicketTold): Dated[] => {
  if (entry.kind === "state") return stateOf(entry, told);
  if (entry.kind === "review") return reviewOf(entry, told);
  if (entry.kind === "ask") return [askOf(entry, told)];
  if (entry.kind === "decide") {
    const { at, from, text, thread, who } = entry;
    return [said({ at, id: `decide:${thread}`, speaker: told.speakerOf({ from, who }), text })];
  }
  if (entry.kind === "ticket" && entry.team)
    return [noted({ at: entry.at, text: `Went to # ${told.placeOf(entry.team)}` })];
  if (entry.kind === "answer") {
    const { asked, at, text, where } = entry;
    return [noted({ at, text: `You answered in # ${told.placeOf(where.slug)}: ${text}`, tip: asked })];
  }
  if (entry.kind !== "mention" || entry.where.kind !== "channel") return [];
  return [
    noted({ at: entry.at, text: `${told.speakerOf(entry).name} brought it up in # ${told.placeOf(entry.where.slug)}` }),
  ];
};

const turnOf = ({ at, failed, options, text, who }: TicketChatTurn, { owner, speakerOf }: TicketTold): Dated =>
  said({
    at,
    id: `turn:${at}`,
    options: options ?? [],
    speaker: who === "you" ? speakerOf({ who: "YOU" }) : owner,
    text: failed ? "That did not work, want me to try again?" : text,
  });

const commentOf = (one: TicketComment, { speakerOf }: TicketTold): Dated =>
  said({ at: one.at, attachments: one.attachments ?? [], id: one.id, speaker: speakerOf(one), text: one.text });

// What happened between two messages is one line, and an hour of quiet opens a new stretch of talk with its time.
const laidOut = (dated: Dated[]): TicketItem[] => {
  const items: TicketItem[] = [];
  let before = 0;
  for (const { at, item } of dated) {
    const last = items.at(-1);
    if (item.kind === "note" && last?.kind === "note") {
      items.splice(-1, 1, { id: last.id, kind: "note", text: `${last.text}, ${item.text}` });
      continue;
    }
    const now = Date.parse(at);
    if (item.kind === "said" && now - before > QUIET_MS)
      items.push({ id: `${TIME}${at}`, kind: "note", text: When.stamp(at) });
    if (item.kind === "said") before = now;
    items.push(item);
  }
  return items;
};

const isBySame = (one: TicketSaid, other?: TicketItem): boolean =>
  other?.kind === "said" && one.speaker.key === other.speaker.key && one.speaker.name === other.speaker.name;

const isAgents = (item: TicketItem): boolean => item.kind === "said" && item.speaker.kind !== "you";

/** Everything said on a ticket, as the chat that goes on under its page. */
const of = (told: TicketTold): TicketItem[] => {
  const items = laidOut(
    [
      ...told.entries.flatMap((one) => entryOf(one, told)),
      ...told.chat.map((one) => turnOf(one, told)),
      ...told.comments.map((one) => commentOf(one, told)),
    ].toSorted((a, b) => a.at.localeCompare(b.at)),
  );
  const heardAt = told.isWriting ? items.length : items.findLastIndex(isAgents);
  return items.map((item, at) => {
    if (item.kind !== "said") return item;
    const hasAbove = isBySame(item, items[at - 1]);
    const isOther = item.speaker.kind !== "you" && item.speaker.name !== told.owner.name;
    return {
      ...item,
      hasAbove,
      hasBelow: isBySame(item, items[at + 1]),
      isNamed: isOther && !hasAbove,
      isRead: at < heardAt,
    };
  });
};

/** The agent's words that still wait for you, which your own words after them do not take the answers from. */
const lastOf = (items: TicketItem[]): TicketSaid | undefined => {
  const at = items.findLastIndex((one) => isAgents(one) || (one.kind === "note" && !one.id.startsWith(TIME)));
  const item = items[at];
  return item?.kind === "said" ? item : undefined;
};

export const TicketThread = { lastOf, of };
