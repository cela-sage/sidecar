import { Parts } from "../../../shared/utils/parts.ts";
import type { HistoryEntry } from "../../../shared/types/workstream/history.ts";
import type { AskThread, TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { Threads } from "../comment/thread.ts";
import { TaskRecord } from "../tasks/record.ts";
import { Ask } from "./ask.ts";
import type { Caller } from "./caller.ts";
import { TaskFiles } from "./file.ts";
import { TaskHistory } from "./history.ts";

export interface Read {
  file: TaskFile;
  entries: HistoryEntry[];
  asks: AskThread[];
}

const { append: record, now, saidBy } = TaskRecord;

export interface Heard {
  caller: Caller;
  kind: "turn" | "message";
  text: string;
  slug?: string;
}

// A probe's conversation is a throwaway the probe sweeps, so nothing it says or is told lands in a real workstream's history.
const hearersOf = ({ caller: { seat }, kind, slug }: Heard): TaskFile[] => {
  if (seat?.probe) return [];
  if (slug && kind === "message") return TaskFiles.all().filter((one) => one.slug === slug);
  if (seat?.role !== "IC") return [];
  return TaskFiles.all().filter((one) => Seated.worksOn(seat, one));
};

const noLead = ({ slug, why }: { slug: string; why: string }): void => {
  const file = TaskFiles.all().find((one) => one.slug === slug);
  if (file) record(file, { at: now(), who: "YOU", kind: "no-lead", why });
};

const heard = (given: Heard): TaskFile[] => {
  const { caller, kind, text } = given;
  if (!caller.from || !text.trim()) return [];
  const tasks = hearersOf(given);
  for (const file of tasks) {
    const at = now();
    const said = text.trim();
    record(
      file,
      kind === "turn"
        ? { at, who: "IC", from: caller.from, kind: "turn", text: said }
        : {
            at,
            who: "YOU",
            kind: "message",
            text: said,
            to: caller.from,
            ...filled({ role: caller.seat?.role }),
          },
    );
  }
  return tasks;
};

const edited = ({ file, before, after }: { file: TaskFile; before: string; after: string }): void => {
  const parts = Parts.changed(before, after);
  if (parts.length) record(file, { at: now(), who: "YOU", kind: "content", parts });
};

const read = ({ given, caller }: { given: string; caller: Caller }): Read => {
  const file = TaskFiles.open(given);
  const entries = TaskHistory.read(file.slug);
  if (caller.who === "DL") TaskHistory.append(file.slug, { ...saidBy(caller), kind: "read" });
  return { file, entries, asks: Ask.of(Threads.read(file.path).threads) };
};

export const TaskNotes = { edited, heard, noLead, read };
