import type { ConversationTurn } from "./turn/parse.ts";

export interface Sequenced {
  text: string;
  kind?: string;
  out?: string;
}

export interface CommandReceipts<T extends Sequenced> {
  join: (turn: T, held: readonly T[]) => boolean;
  clear: () => void;
}

const isNote = ({ kind }: Sequenced): boolean => kind === "note" || kind === "summary";

const STEPS = new Set(["acting", "note", "thinking"]);

export const isStep = ({ kind = "" }: Sequenced): boolean => STEPS.has(kind);

export const isRun = (turn: Sequenced): boolean => turn.kind === "narration" || isStep(turn);

const NAMING = /\bsidecar title\b/;

export const isHookTalk = ({ isAfter, kind, call }: ConversationTurn): boolean =>
  !!isAfter && (kind !== "acting" || (call?.kind === "run" && NAMING.test(call.command)));

// A compaction emits the same note from two entries seconds apart, so `at` cannot join them.
export const echoesNote = (turn: Sequenced, previous?: Sequenced): boolean =>
  !!previous && isNote(turn) && isNote(previous) && previous.text === turn.text && previous.out === turn.out;

// The terminal writes a typed command as raw input and again as a receipt, possibly in another slice, so a receipt is the command still unpaired.
export const commandReceipts = <T extends Sequenced>(): CommandReceipts<T> => {
  const receipts = new Set<T>();
  return {
    join: (turn, held) => {
      if (turn.kind !== "command") return false;
      const typed = held.findLast((row) => !isNote(row));
      if (typed?.kind !== "command" || typed.text !== turn.text || receipts.has(typed)) return false;
      receipts.add(turn);
      return true;
    },
    clear: () => receipts.clear(),
  };
};

export interface ReadRuns {
  repeats: (turn: ConversationTurn) => boolean;
  clear: () => void;
}

// Runs stay out of a reader's turns, so a replay of one is recognised here instead.
export const readRuns = (): ReadRuns => {
  const heard = new Set<string>();
  return {
    repeats: (turn) => {
      if (turn.kind !== "acting" && turn.kind !== "narration" && turn.kind !== "thinking") return false;
      const key = turn.row ?? `${turn.at}|${turn.ref ?? turn.text}`;
      if (heard.has(key)) return true;
      heard.add(key);
      return false;
    },
    clear: () => heard.clear(),
  };
};
