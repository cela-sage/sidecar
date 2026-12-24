export interface Busy {
  doing: boolean;
  asking: boolean;
  compacting?: true;
  // A tool call is open, so the turn is Working. A turn with none open is Thinking: reading, reasoning or writing.
  acting?: true;
}

export interface BusyTurn {
  role: "user" | "assistant" | "system";
  text?: string;
  kind?: string;
  tool?: string;
  queued?: boolean;
}

export interface Edges {
  turn: boolean;
  compact: boolean;
}

const IDLE: Busy = { doing: false, asking: false };
const SPEAKING = new Set(["message", "narration", "thinking"]);
const CALM: Edges = { turn: false, compact: false };

// An interrupted turn rarely writes its turn_duration line, so the interruption itself ends it.
const isOver = ({ kind, text }: BusyTurn): boolean => kind === "end" || (kind === "note" && text === "Interrupted");

const next = (was: Busy, turn: BusyTurn): Busy => {
  if (isOver(turn)) return IDLE;
  if (turn.kind === "done") return { doing: was.doing, asking: false };
  if (turn.role === "user") return turn.queued ? was : { doing: true, asking: false };
  if (turn.role === "system") return was;
  if (turn.kind === "acting") {
    const asking = turn.tool === "AskUserQuestion";
    return { doing: true, asking, ...(asking ? {} : { acting: true as const }) };
  }
  return SPEAKING.has(turn.kind ?? "") ? { doing: true, asking: false } : IDLE;
};

// A mod that reports its turns is the only thing that starts one, so a transcript row can only say a question is open
// or a tool is running inside the turn the mod reported.
const told = ({ asking, acting }: Busy, { turn, compact }: Edges): Busy => ({
  doing: turn || compact || asking,
  asking,
  ...(compact ? { compacting: true as const } : {}),
  ...(acting && turn && !compact ? { acting } : {}),
});

const same = (a: Busy, b: Busy): boolean =>
  a.doing === b.doing && a.asking === b.asking && a.compacting === b.compacting && a.acting === b.acting;

export const BusyRules = { CALM, IDLE, next, same, told };
