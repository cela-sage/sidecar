import type { Speaker } from "~/utils/channel/cast";
import type { ConversationBlock } from "~/utils/conversation/blocks";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import type { TicketAttachment, TicketChatTurn, TicketComment } from "~~/shared/types/ticket";
import type { HistoryEntry, HistoryKind } from "~~/shared/types/workstream/history";
import type { TaskState, Tester } from "~~/shared/types/workstream/state";
import { filled } from "../../../shared/utils/filled.ts";
import { ConversationBlocks } from "../conversation/blocks.ts";

/** Something said on a ticket, or done to it where nobody said it. */
export interface TicketLine {
  id: string;
  at: string;
  text: string;
  /** The ask on the ticket that these words put to you, as a question or as what a lead would answer. */
  asks?: string;
  attachments?: TicketAttachment[];
  /** What can be pressed to answer it. */
  options?: string[];
  /** Which of the ask's options a lead would take, counted from one. */
  pick?: number;
  speaker?: Speaker;
  tip?: string;
  /** Written with the ticket's assistant, whose answers read as an agent's do. */
  isDraft?: true;
}

export interface TicketTold {
  chat: TicketChatTurn[];
  comments: TicketComment[];
  entries: HistoryEntry[];
  /** The key of the chat they make. */
  key: string;
  isWriting: boolean;
  /** Whom the ticket is with, who also writes its page. */
  owner: Speaker;
  placeOf: (slug: string) => string;
  speakerOf: (said: Pick<TicketComment, "from" | "key" | "who">) => Speaker;
}

export interface TicketThreadOf {
  blocks: ConversationBlock[];
  lines: TicketLine[];
}

type EntryOf<K extends HistoryKind> = Extract<HistoryEntry, { kind: K }>;

const TESTED: Record<Tester, string> = { pr: "Merged", qa: "passed it", you: "signed it off" };
const ROLE: Record<Speaker["kind"], ConversationTurn["role"]> = {
  agent: "assistant",
  you: "user",
};

const noted = ({ at, text, tip }: Pick<TicketLine, "at" | "text" | "tip">): TicketLine => ({
  at,
  id: `note:${at}:${text}`,
  text,
  ...filled({ tip }),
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
const stateOf = ({ at, from, move, on, reason, who }: EntryOf<"state">, { speakerOf }: TicketTold): TicketLine[] => {
  const speaker = speakerOf({ from, who });
  if (reason && speaker.kind !== "you") return [{ at, id: `state:${at}`, speaker, text: reason }];
  const text = MOVED[move.now]?.(speaker.name, on ?? "user");
  return text ? [noted({ at, text, tip: reason })] : [];
};

const reviewOf = ({ at, from, note, step, verdict, who }: EntryOf<"review">, { speakerOf }: TicketTold): TicketLine => {
  const speaker = speakerOf({ from, who });
  if (verdict === "back") return { at, id: `back:${at}`, speaker, text: note ?? "" };
  return noted({ at, text: step === "pr" ? TESTED.pr : `${speaker.name} ${TESTED[step]}`, tip: note });
};

// An Individual Contributor can settle on what its lead already said, so a settled question is told and never drawn as its words.
const judgedOf = (
  { at, from, pick, settled, text, thread, who }: EntryOf<"judge">,
  { speakerOf }: TicketTold,
): TicketLine => {
  const speaker = speakerOf({ from, who });
  if (settled) return noted({ at, text: `${speaker.name} settled it: ${text}` });
  return { asks: thread, at, id: `judge:${at}`, speaker, text, ...filled({ pick }) };
};

const entryOf = (entry: HistoryEntry, told: TicketTold): TicketLine[] => {
  const { placeOf, speakerOf } = told;
  if (entry.kind === "state") return stateOf(entry, told);
  if (entry.kind === "review") return [reviewOf(entry, told)];
  if (entry.kind === "judge") return [judgedOf(entry, told)];
  if (entry.kind === "ask") {
    const { at, from, options, text, thread, who } = entry;
    return [{ asks: thread, at, id: `ask:${thread}`, options, speaker: speakerOf({ from, who }), text }];
  }
  if (entry.kind === "decide") {
    const { at, from, text, thread, who } = entry;
    return [{ at, id: `decide:${thread}`, speaker: speakerOf({ from, who }), text }];
  }
  if (entry.kind === "ticket" && entry.team) return [noted({ at: entry.at, text: `Went to # ${placeOf(entry.team)}` })];
  if (entry.kind === "answer") {
    const { asked, at, text, where } = entry;
    return [noted({ at, text: `You answered in # ${placeOf(where.slug)}: ${text}`, tip: asked })];
  }
  if (entry.kind !== "mention" || entry.where.kind !== "channel") return [];
  return [noted({ at: entry.at, text: `${speakerOf(entry).name} brought it up in # ${placeOf(entry.where.slug)}` })];
};

const draftOf = ({ at, failed, options, text, who }: TicketChatTurn, { owner, speakerOf }: TicketTold): TicketLine => ({
  at,
  id: `turn:${at}`,
  isDraft: true,
  speaker: who === "you" ? speakerOf({ who: "YOU" }) : owner,
  text: failed ? "That did not work, want me to try again?" : text,
  ...filled({ options }),
});

const commentOf = (one: TicketComment, { speakerOf }: TicketTold): TicketLine => ({
  at: one.at,
  id: one.id,
  speaker: speakerOf(one),
  text: one.text,
  ...filled({ attachments: one.attachments }),
});

const isAgents = ({ speaker }: TicketLine): boolean => !!speaker && speaker.kind !== "you";

// What happened between two messages is one line.
const joined = (lines: TicketLine[]): TicketLine[] => {
  const out: TicketLine[] = [];
  for (const line of lines) {
    const last = out.at(-1);
    if (line.speaker || !last || last.speaker) out.push(line);
    else out.splice(-1, 1, { at: last.at, id: last.id, text: `${last.text}, ${line.text}` });
  }
  return out;
};

const linesOf = (told: TicketTold): TicketLine[] => {
  const all = [
    ...told.entries.flatMap((one) => entryOf(one, told)),
    ...told.chat.map((one) => draftOf(one, told)),
    ...told.comments.map((one) => commentOf(one, told)),
  ].filter(({ attachments, text }) => text || attachments?.length);
  return joined(all.toSorted((a, b) => a.at.localeCompare(b.at)));
};

const turnOf = ({ at, attachments, id, isDraft, speaker, text }: TicketLine): ConversationTurn => ({
  at: Date.parse(at),
  role: speaker ? ROLE[speaker.kind] : "system",
  row: id,
  text,
  ...(isDraft || !speaker ? {} : { kind: "message" }),
  ...(attachments ? { attached: attachments.map(({ path }) => ({ kind: "file", path })) } : {}),
});

/** Everything said on a ticket, as the chat that goes on under its page, where an answer shows that what came before it was read. */
const of = (told: TicketTold): TicketThreadOf => {
  const lines = linesOf(told);
  const byRow = new Map(lines.map((line) => [line.id, line]));
  const heardAt = told.isWriting ? lines.length : lines.findLastIndex(isAgents);
  const stream = lines.map((line, at): ConversationTurn => {
    const isUnread = line.speaker?.kind === "you" && at >= heardAt;
    return { ...turnOf(line), ...(isUnread ? { queued: true } : {}) };
  });
  const drawn = ConversationBlocks.of({ detail: "default", key: told.key, open: {}, runs: [], stream });
  const blocks = drawn.map((block): ConversationBlock => {
    const line = byRow.get(block.key);
    if (block.kind === "note") return { ...block, ...filled({ tip: line?.tip }) };
    if (block.kind !== "said" || !line?.speaker) return block;
    const isNamed = line.speaker.name !== told.owner.name;
    return { ...block, by: line.speaker, ...(isNamed ? { isNamed } : {}) };
  });
  return { blocks, lines };
};

/** The agent's words that still wait for you, which your own words after them do not take the answers from. */
const lastOf = (lines: TicketLine[]): TicketLine | undefined => {
  const line = lines.findLast((one) => !one.speaker || isAgents(one));
  return line?.speaker && line;
};

export const TicketThread = { lastOf, of };
