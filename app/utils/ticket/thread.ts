import type { Speaker } from "~/utils/channel/cast";
import type { NoteItem } from "~/utils/channel/event";
import type { TaskMeta } from "~/utils/workstream/look";
import type { TicketAttachment, TicketChatTurn, TicketComment } from "~~/shared/types/ticket";
import type { HistoryEntry, HistoryKind } from "~~/shared/types/workstream/history";
import type { TaskState, Tester } from "~~/shared/types/workstream/state";

export interface TicketSaid {
  kind: "said";
  id: string;
  at: string;
  speaker: Speaker;
  text: string;
  attachments: TicketAttachment[];
  /** The ticket's description goes with these words. */
  hasPage: boolean;
  isFollowing: boolean;
}

export type TicketItem = NoteItem | TicketSaid;

export interface TicketTold {
  chat: TicketChatTurn[];
  comments: TicketComment[];
  entries: HistoryEntry[];
  meta: TaskMeta;
  /** Whom the ticket is with, who also writes its description. */
  owner: Speaker;
  placeOf: (slug: string) => string;
  speakerOf: (said: Pick<TicketComment, "from" | "key" | "who">) => Speaker;
}

interface Dated {
  at: string;
  item: TicketItem;
}

type EntryOf<K extends HistoryKind> = Extract<HistoryEntry, { kind: K }>;

const TESTED: Record<Tester, string> = { pr: "Merged", qa: "passed it", you: "signed it off" };

const said = (given: Pick<TicketSaid, "at" | "id" | "speaker" | "text"> & Partial<TicketSaid>): Dated => ({
  at: given.at,
  item: { attachments: [], hasPage: false, isFollowing: false, kind: "said", ...given },
});

const noted = ({ at, text, tip }: { at: string; text: string; tip?: string }): Dated => ({
  at,
  item: { kind: "note", id: `note:${at}:${text}`, text, ...(tip ? { tip } : {}) },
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

const stateOf = ({ at, from, move, on, reason, who }: EntryOf<"state">, { speakerOf }: TicketTold): Dated[] => {
  const text = MOVED[move.now]?.(speakerOf({ from, who }).name, on ?? "user");
  return text ? [noted({ at, text, tip: reason })] : [];
};

const reviewOf = ({ at, from, note, step, verdict, who }: EntryOf<"review">, { speakerOf }: TicketTold): Dated[] => {
  const speaker = speakerOf({ from, who });
  if (verdict === "back") return [said({ at, id: `back:${at}`, speaker, text: note ?? "" })];
  const text = step === "pr" ? TESTED.pr : `${speaker.name} ${TESTED[step]}`;
  return [noted({ at, text, tip: note })];
};

const entryOf = (entry: HistoryEntry, told: TicketTold): Dated[] => {
  if (entry.kind === "state") return stateOf(entry, told);
  if (entry.kind === "review") return reviewOf(entry, told);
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

const openedOf = ({ entries, meta, owner, speakerOf }: TicketTold): Dated => {
  const [first] = entries;
  const speaker = first ? speakerOf(first) : owner;
  const at = first?.at ?? "";
  return said({ at, hasPage: true, id: "opened", speaker, text: meta.description ?? "" });
};

const turnOf = ({ at, failed, proposal, text, who, wrote }: TicketChatTurn, { owner, speakerOf }: TicketTold): Dated =>
  said({
    at,
    hasPage: !!proposal && !!wrote,
    id: `turn:${at}`,
    speaker: who === "you" ? speakerOf({ who: "YOU" }) : owner,
    text: failed ? "That did not work, want me to try again?" : text,
  });

const commentOf = (one: TicketComment, { speakerOf }: TicketTold): Dated =>
  said({ at: one.at, attachments: one.attachments ?? [], id: one.id, speaker: speakerOf(one), text: one.text });

const follow = (item: TicketItem, before?: TicketItem): TicketItem => {
  if (item.kind !== "said" || before?.kind !== "said") return item;
  return { ...item, isFollowing: item.speaker.key === before.speaker.key && item.speaker.name === before.speaker.name };
};

/** Everything a ticket has to tell, as one thread that starts with what was asked. */
const of = (told: TicketTold): TicketItem[] => {
  const rest = [
    ...told.entries.flatMap((one) => entryOf(one, told)),
    ...told.chat.map((one) => turnOf(one, told)),
    ...told.comments.map((one) => commentOf(one, told)),
  ].toSorted((a, b) => a.at.localeCompare(b.at));
  const items = [openedOf(told), ...rest].map(({ item }) => item);
  return items.map((item, at) => follow(item, items[at - 1]));
};

export const TicketThread = { of };
