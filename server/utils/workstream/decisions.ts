import type { HistoryEntry } from "../../../shared/types/workstream/history.ts";
import type { Who } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { TaskHistory } from "./history.ts";

type EntryOf<K extends HistoryEntry["kind"]> = Extract<HistoryEntry, { kind: K }>;

export interface LeadsRead {
  who: Who;
  text: string;
  pick?: string;
}

export interface Decision {
  id: string;
  at: string;
  who: Who;
  question?: string;
  text: string;
  recordedBy?: string;
  read?: LeadsRead;
}

const isKind =
  <K extends HistoryEntry["kind"]>(kind: K) =>
  (entry: HistoryEntry): entry is EntryOf<K> =>
    entry.kind === kind;

const answered = ({ asked, at, source, text, verdict, where, who }: EntryOf<"answer">): Decision => ({
  id: verdict ? `${where.slug}:${where.post}` : source,
  at,
  who,
  question: asked,
  text,
});

const readOf = (judged: EntryOf<"judge">, pick?: string): LeadsRead => ({
  who: judged.who,
  text: judged.text,
  ...filled({ pick }),
});

const threadOf = (id: string, said: HistoryEntry[]): Decision[] => {
  const asked = said.find(isKind("ask"));
  const judged = said.findLast(isKind("judge"));
  const decided = said.findLast(isKind("decide"));
  const picked = judged?.pick ? asked?.options[judged.pick - 1]?.label : undefined;
  const question = asked?.text;
  if (decided) {
    const { at, recordedBy, text, who } = decided;
    const read = judged && readOf(judged, picked === text ? undefined : picked);
    return [{ id, at, who, text, ...filled({ question, recordedBy, read }) }];
  }
  if (!judged?.settled) return [];
  const { at, text, who } = judged;
  return [{ id, at, who, text: picked ?? text, ...filled({ question }), ...(picked ? { read: readOf(judged) } : {}) }];
};

const of = (slug: string): Decision[] => {
  const entries = TaskHistory.read(slug);
  const threads = Map.groupBy(entries, (entry) => ("thread" in entry ? entry.thread : ""));
  return [
    ...entries.filter(isKind("answer")).map(answered),
    ...[...threads].flatMap(([id, said]) => (id ? threadOf(id, said) : [])),
  ];
};

const isTheUsers = ({ recordedBy, who }: Decision): boolean => who === "YOU" || !!recordedBy;

export const Decisions = { isTheUsers, of };
