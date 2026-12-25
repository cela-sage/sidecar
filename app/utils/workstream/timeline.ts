import { union } from "es-toolkit";
import type { HistoryEntry, HistoryKind, MentionWhere, SaidBy } from "../../../shared/types/workstream/history.ts";
import type { TaskState, Who } from "../../../shared/types/workstream/state.ts";
import { HistoryLines } from "../../../shared/utils/workstream/history.ts";

export interface TimelineRow {
  key: number;
  at: string;
  who: Who;
  /** The conversation that did it, which names it with its face. */
  from?: string;
  kind: HistoryKind;
  lead: string;
  text: string;
  chips: string[];
  isDecision: boolean;
  thread?: string;
  parts?: string[];
  by?: SaidBy;
  where?: MentionWhere;
  folded: number[];
}

export interface TaskStory {
  settledBy?: Who;
  recordedBy?: string;
  waiting?: { on?: string; reason?: string; since: string };
  resumed?: { on?: string; at: string; waited: string };
  finished?: { at: string };
  archived?: { at: string; who: Who };
}

const FOLD_MS = 30 * 60_000;

const threadOf = (entry: HistoryEntry): string | undefined =>
  entry.kind === "ask" || entry.kind === "judge" || entry.kind === "decide" ? entry.thread : undefined;

const sameRun = (row: TimelineRow, entry: HistoryEntry): boolean => {
  if (row.kind !== entry.kind || row.who !== entry.who) return false;
  if (entry.kind === "turn") return true;
  return entry.kind === "content" && row.by === entry.by && Date.parse(row.at) - Date.parse(entry.at) < FOLD_MS;
};

// Only what the line does not say earns a chip: what moved, and the option a judge picked.
const chipsOf = (entry: HistoryEntry): string[] => [
  ...(entry.kind === "judge" && entry.pick ? [`picked option ${entry.pick}`] : []),
  ...("move" in entry && entry.move ? [`${entry.move.was} to ${entry.move.now}`] : []),
];

const rowOf = (entry: HistoryEntry, key: number): TimelineRow => {
  const line = HistoryLines.of(entry);
  const thread = threadOf(entry);
  return {
    key,
    at: entry.at,
    who: entry.who,
    ...(entry.from ? { from: entry.from } : {}),
    kind: entry.kind,
    lead: line.lead,
    text: line.text,
    chips: chipsOf(entry),
    isDecision: line.isDecision,
    ...(thread ? { thread } : {}),
    ...(entry.kind === "content" ? { parts: entry.parts, ...(entry.by ? { by: entry.by } : {}) } : {}),
    ...(entry.kind === "mention" || entry.kind === "answer" ? { where: entry.where } : {}),
    folded: [key],
  };
};

export interface TimelineMergedOptions {
  row: TimelineRow;
  entry: HistoryEntry;
  key: number;
}

const merged = ({ row, entry, key }: TimelineMergedOptions): TimelineRow => {
  const folded = [...row.folded, key];
  if (entry.kind === "turn") return { ...row, folded, chips: [`${folded.length} turns`] };
  if (entry.kind !== "content") return row;
  const parts = union(row.parts ?? [], entry.parts);
  return { ...row, folded, parts, text: HistoryLines.of({ ...entry, parts }).text };
};

const rows = (entries: HistoryEntry[], { decisionsOnly = false }: { decisionsOnly?: boolean } = {}): TimelineRow[] => {
  const out: TimelineRow[] = [];
  for (let key = entries.length - 1; key >= 0; key--) {
    const entry = entries[key];
    if (!entry || entry.kind === "read") continue;
    if (decisionsOnly && !HistoryLines.of(entry).isDecision) continue;
    const last = out.at(-1);
    if (last && !decisionsOnly && sameRun(last, entry)) out[out.length - 1] = merged({ row: last, entry, key });
    else out.push(rowOf(entry, key));
  }
  return out;
};

const readAt = (entries: HistoryEntry[]): string | undefined =>
  entries.findLast((entry) => entry.kind === "read" && entry.who === "DL")?.at;

const dividerAt = (list: TimelineRow[], read?: string): number | undefined => {
  if (!read || !list[0] || list[0].at <= read) return undefined;
  return list.find((row) => row.at <= read)?.key;
};

const span = (from: string, to: string): string => {
  const minutes = Math.max(1, Math.round((Date.parse(to) - Date.parse(from)) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.round(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"}`;
};

const story = (entries: HistoryEntry[], state: TaskState): TaskStory => {
  const moves = entries.flatMap((entry) => ("move" in entry && entry.move ? [{ entry, move: entry.move }] : []));
  const last = moves.at(-1);
  if (!last || last.move.now !== state) return {};
  const waited = moves.findLast(({ move }) => move.now === "waiting")?.entry;
  const on = waited?.kind === "state" ? waited.on : undefined;
  if (state === "waiting" && last.entry.kind === "state") {
    const { at, reason } = last.entry;
    return { waiting: { ...(on ? { on } : {}), ...(reason ? { reason } : {}), since: at } };
  }
  if (state === "finished") return { finished: { at: last.entry.at } };
  if (state === "archived") return { archived: { at: last.entry.at, who: last.entry.who } };
  if (state !== "running") return {};
  if (last.move.was === "waiting" && waited)
    return { resumed: { ...(on ? { on } : {}), at: last.entry.at, waited: span(waited.at, last.entry.at) } };
  if (last.move.was === "blocked" && last.entry.kind === "decide") {
    const { who, recordedBy } = last.entry;
    return { settledBy: who, ...(recordedBy ? { recordedBy } : {}) };
  }
  return {};
};

export const Timeline = { dividerAt, readAt, rows, span, story };
