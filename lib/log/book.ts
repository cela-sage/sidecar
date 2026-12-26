import type { LogEntry, LogFact, LogSource, SetupFact } from "../../shared/types/log.ts";
import { LogDay } from "./day.ts";

export interface LogNote {
  at?: number;
  from?: LogSource;
}

interface Held {
  entry: LogEntry;
  times: number;
}

const AGAIN_MS = 60_000;
const REPEATS = new Set<LogFact["kind"]>(["error", "failed", "note", "refused", "slow"]);

const VARIES = new Set(["at", "key", "ms"]);

const held = new Map<string, Held>();
let source: LogSource | undefined;
let setup: SetupFact | undefined;
let day = "";

const put = (entry: LogEntry): void => {
  const file = LogDay.fileOf(Date.now());
  if (file !== day) {
    day = file;
    LogDay.forget();
    if (setup && source && entry.kind !== "setup") LogDay.append(file, { at: entry.at, from: source, ...setup });
  }
  LogDay.append(file, entry);
};

// A full disk or a folder that cannot be written must not break what the log only watches.
const tryPut = (entry: LogEntry): void => {
  try {
    put(entry);
  } catch {
    return;
  }
};

const settle = (what: string): void => {
  const one = held.get(what);
  held.delete(what);
  if (one?.times) tryPut({ ...one.entry, at: new Date().toISOString(), times: one.times });
};

const again = (same: Held, entry: LogEntry): void => {
  same.times += 1;
  if ("ms" in entry && "ms" in same.entry) same.entry.ms = Math.max(entry.ms ?? 0, same.entry.ms ?? 0);
};

const note = (fact: LogFact, { at = Date.now(), from = source }: LogNote = {}): void => {
  if (!source || !from) return;
  if (fact.kind === "setup") setup = fact;
  const entry: LogEntry = { at: new Date(at).toISOString(), from, ...fact };
  if (!REPEATS.has(fact.kind)) return tryPut(entry);
  const what = JSON.stringify(entry, (name, value: unknown) => (VARIES.has(name) ? undefined : value));
  const same = held.get(what);
  if (same) return again(same, entry);
  held.set(what, { entry, times: 0 });
  setTimeout(settle, AGAIN_MS, what).unref();
  tryPut(entry);
};

const open = (from: LogSource): void => {
  source = from;
};

const close = (): void => {
  for (const what of held.keys()) settle(what);
};

export const Log = { close, note, open };
