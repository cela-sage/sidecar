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

export interface BusyStep {
  now: Busy;
  quiet: boolean;
}

export interface Edges {
  turn: boolean;
  compact: boolean;
}

// Tool calls follow a narration in well under this, so a longer silence after one means the turn ended.
const QUIET_MS = 2_500;
const IDLE: Busy = { doing: false, asking: false };
const CALM: Edges = { turn: false, compact: false };

// An interrupted turn rarely writes its turn_duration line, so the interruption itself ends it.
const isOver = ({ kind, text }: BusyTurn): boolean => kind === "end" || (kind === "note" && text === "Interrupted");

const next = (was: Busy, turn: BusyTurn): BusyStep => {
  if (isOver(turn)) return { now: IDLE, quiet: false };
  if (turn.kind === "done") return { now: { doing: was.doing, asking: false }, quiet: false };
  if (turn.role === "user") return { now: turn.queued ? was : { doing: true, asking: false }, quiet: false };
  if (turn.role === "system") return { now: was, quiet: false };
  if (turn.kind === "acting") {
    const asking = turn.tool === "AskUserQuestion";
    return { now: { doing: true, asking, ...(asking ? {} : { acting: true as const }) }, quiet: false };
  }
  if (turn.kind === "narration" || turn.kind === "thinking")
    return { now: { doing: true, asking: false }, quiet: true };
  return { now: IDLE, quiet: false };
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

export const BusyRules = { CALM, IDLE, QUIET_MS, next, same, told };
