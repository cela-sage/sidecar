import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { listDir, readTextSafe } from "../../../lib/files.ts";
import { isObject, splitLines } from "../../../lib/text.ts";
import { Json } from "../../../lib/json.ts";
import type { TurnRequest, WorkedTurn } from "../../../shared/types/turn.ts";
import { entryTurns, QUEUE_ECHO_MS } from "./conversation.ts";
import { Prices } from "./prices.ts";
import { readRange, transcriptIndex, type TranscriptRef } from "./transcripts.ts";

interface Figures {
  output: number;
  newInput: number;
  cacheReads: number;
  usd: number;
  pricedAs?: string;
}

interface Use extends Figures {
  chars: number;
  perOutput: number;
}

interface MessageUse {
  id: string;
  use: Use;
  stop?: string;
}

interface Opened {
  at: number;
  until: number;
  messages: Map<string, Use>;
  last?: string;
  stop?: string;
}

interface Closed extends Figures {
  at: number;
  until: number;
  ms: number;
  isStopped: boolean;
}

interface Fold {
  offset: number;
  closed: Closed[];
  open?: Opened;
  settled?: { row: Closed; open: Opened };
  said?: { text: string; at: number };
  branch?: string;
  request?: TurnRequest & { branch?: string };
}

interface AgentUse extends Figures {
  id: string;
  at: number;
}

const CHARS_PER_TOKEN = 4;
const FOLDS_KEPT = 32;
const AGENT_FILE = /^agent-(.+)\.jsonl$/;

const folds = new Map<string, Fold>();
const agentFiles = new Map<string, { size: number; mtimeMs: number; use?: AgentUse }>();
const refs = new Map<string, TranscriptRef>();

const refOf = (key: string): TranscriptRef | undefined => {
  const held = refs.get(key);
  if (held && existsSync(held.path)) return held;
  const found = transcriptIndex().get(key);
  if (found) refs.set(key, found);
  return found;
};

const count = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);

const charsOf = (content: unknown): number => {
  if (!Array.isArray(content)) return 0;
  let chars = 0;
  for (const part of content) {
    if (!isObject(part)) continue;
    if (part.type === "text") chars += String(part.text ?? "").length;
    else if (part.type === "thinking") chars += String(part.thinking ?? "").length;
    else if (part.type === "tool_use") chars += JSON.stringify(part.input ?? {}).length;
  }
  return chars;
};

const useOf = (entry: Record<string, unknown>): MessageUse | undefined => {
  if (entry.type !== "assistant" || !isObject(entry.message)) return undefined;
  const { id, model, usage, content, stop_reason: stop } = entry.message;
  if (typeof id !== "string" || !isObject(usage)) return undefined;
  const { input_tokens, output_tokens, cache_creation, cache_creation_input_tokens, cache_read_input_tokens, speed } =
    usage;
  const written = count(cache_creation_input_tokens);
  const writtenLong = count(Json.record(cache_creation)?.ephemeral_1h_input_tokens);
  const isFast = speed === "fast";
  const pricedAs = Prices.standInFor(model);
  return {
    id,
    ...(typeof stop === "string" ? { stop } : {}),
    use: {
      output: count(output_tokens),
      newInput: count(input_tokens) + written,
      cacheReads: count(cache_read_input_tokens),
      chars: charsOf(content),
      ...(pricedAs ? { pricedAs } : {}),
      perOutput: Prices.perOutput(model, isFast),
      usd: Prices.usdOf({
        model,
        isFast,
        input: count(input_tokens),
        writtenShort: written - writtenLong,
        writtenLong,
        read: count(cache_read_input_tokens),
        output: count(output_tokens),
      }),
    },
  };
};

// A message's rows repeat its usage, one row per block, so it counts once at its largest.
const merged = (held: Use | undefined, use: Use): Use =>
  held
    ? {
        output: Math.max(held.output, use.output),
        newInput: Math.max(held.newInput, use.newInput),
        cacheReads: Math.max(held.cacheReads, use.cacheReads),
        chars: held.chars + use.chars,
        ...(use.pricedAs ? { pricedAs: use.pricedAs } : {}),
        perOutput: use.perOutput,
        usd: Math.max(held.usd, use.usd),
      }
    : use;

const summed = (uses: Figures[]): Figures => {
  const pricedAs = uses.find((one) => one.pricedAs)?.pricedAs;
  const total = { output: 0, newInput: 0, cacheReads: 0, usd: 0 };
  for (const one of uses) {
    total.output += one.output;
    total.newInput += one.newInput;
    total.cacheReads += one.cacheReads;
    total.usd += one.usd;
  }
  return { ...total, ...(pricedAs ? { pricedAs } : {}) };
};

// A stopped message wrote only the figure its stream opened with, so what it had said by then stands in for it.
export interface WorkedCloseOptions {
  open: Opened;
  isStopped: boolean;
  ms?: number;
}

const closedOf = ({ open, isStopped, ms = open.until - open.at }: WorkedCloseOptions): Closed => {
  const { at, until, messages, last } = open;
  const cut = isStopped && last ? messages.get(last) : undefined;
  const extra = cut ? Math.max(0, Math.ceil(cut.chars / CHARS_PER_TOKEN) - cut.output) : 0;
  const total = summed([...messages.values()]);
  return {
    at,
    until,
    ms,
    isStopped,
    ...total,
    output: total.output + extra,
    usd: total.usd + extra * (cut?.perOutput ?? 0),
  };
};

const isFinished = (open: Opened): boolean => open.stop === "end_turn" || open.stop === "stop_sequence";

const settle = (fold: Fold): void => {
  if (fold.open?.messages.size) fold.closed.push(closedOf({ open: fold.open, isStopped: !isFinished(fold.open) }));
  fold.open = undefined;
};

// An answer with no wake-up since the stop, only hook context, is a Stop guard's nudge and belongs to the settled turn.
const reopen = (fold: Fold): void => {
  if (!fold.settled) return;
  fold.closed.pop();
  fold.open = fold.settled.open;
  fold.settled = undefined;
};

const requestOf = (entry: Record<string, unknown>, branch: string | undefined): Fold["request"] => {
  const { prNumber, prUrl } = entry;
  if (typeof prUrl !== "string" || typeof prNumber !== "number") return undefined;
  return {
    label: `${prUrl.includes("gitlab") ? "!" : "#"}${prNumber}`,
    url: prUrl,
    ...(branch ? { branch } : {}),
  };
};

const foldEntry = (fold: Fold, entry: Record<string, unknown>): void => {
  if (entry.isSidechain === true) return;
  if (typeof entry.gitBranch === "string" && entry.gitBranch)
    fold.branch = entry.gitBranch === "HEAD" ? undefined : entry.gitBranch;
  if (entry.type === "pr-link") {
    fold.request = requestOf(entry, fold.branch) ?? fold.request;
    return;
  }
  for (const turn of entryTurns(entry)) {
    if (turn.role !== "assistant" && turn.kind !== "stop" && turn.kind !== "end") fold.settled = undefined;
    if (turn.role === "user" && !turn.queued && !turn.joined) {
      const isEcho = fold.said?.text === turn.text && turn.at - fold.said.at < QUEUE_ECHO_MS;
      fold.said = { text: turn.text, at: turn.at };
      if (isEcho) continue;
      settle(fold);
      fold.open = { at: turn.at, until: turn.at, messages: new Map() };
      continue;
    }
    const isNextMessage = turn.kind === "drop" || (turn.role === "user" && (turn.queued || turn.joined));
    if (fold.open && !isNextMessage) fold.open.until = Math.max(fold.open.until, turn.at);
    if (turn.kind === "end" && fold.settled) {
      const { row } = fold.settled;
      row.ms = count(entry.durationMs) || row.ms;
      row.until = Math.max(row.until, turn.at);
      fold.settled = undefined;
    } else if (turn.kind === "end" && fold.open) {
      fold.closed.push(closedOf({ open: fold.open, isStopped: false, ms: count(entry.durationMs) || undefined }));
      fold.open = undefined;
    } else if (turn.kind === "stop" && fold.open && isFinished(fold.open)) {
      const row = closedOf({ open: fold.open, isStopped: false });
      fold.settled = { row, open: fold.open };
      fold.closed.push(row);
      fold.open = undefined;
    } else if (turn.kind === "note" && turn.text === "Interrupted" && fold.open) {
      fold.closed.push(closedOf({ open: fold.open, isStopped: true }));
      fold.open = undefined;
    }
  }
  const said = useOf(entry);
  if (!said) return;
  const at = Date.parse(String(entry.timestamp));
  reopen(fold);
  fold.open ??= { at, until: at, messages: new Map() };
  fold.open.messages.set(said.id, merged(fold.open.messages.get(said.id), said.use));
  fold.open.last = said.id;
  fold.open.stop = said.stop ?? fold.open.stop;
  fold.open.until = Math.max(fold.open.until, at);
};

const foldOf = ({ path, size }: TranscriptRef): Fold => {
  const held = folds.get(path);
  const fold = held && held.offset <= size ? held : { offset: 0, closed: [] };
  const read = readRange({ path, from: fold.offset, to: Number.POSITIVE_INFINITY });
  if (read) {
    for (const line of splitLines(read.text)) {
      const entry = Json.recordOf(line);
      if (entry) foldEntry(fold, entry);
    }
    fold.offset = read.end;
  }
  folds.delete(path);
  folds.set(path, fold);
  for (const oldest of folds.keys()) {
    if (folds.size <= FOLDS_KEPT) break;
    folds.delete(oldest);
  }
  return fold;
};

const agentUseOf = (file: string, id: string): AgentUse | undefined => {
  const uses = new Map<string, Use>();
  let at: number | undefined;
  for (const line of splitLines(readTextSafe(file) ?? "")) {
    const entry = Json.recordOf(line);
    if (!entry) continue;
    at ??= Date.parse(String(entry.timestamp));
    const said = useOf(entry);
    if (said) uses.set(said.id, merged(uses.get(said.id), said.use));
  }
  return at ? { id, at, ...summed([...uses.values()]) } : undefined;
};

// A side question writes a file here too, with no meta beside it, and no one started it as an agent.
const agentsIn = (dir: string): AgentUse[] =>
  listDir(dir).flatMap((name) => {
    const id = AGENT_FILE.exec(name)?.[1];
    const file = join(dir, name);
    if (!id || !existsSync(join(dir, `agent-${id}.meta.json`))) return [];
    try {
      const { size, mtimeMs } = statSync(file);
      const held = agentFiles.get(file);
      if (held?.size === size && held.mtimeMs === mtimeMs) return held.use ?? [];
      const use = agentUseOf(file, id);
      agentFiles.set(file, { size, mtimeMs, use });
      return use ?? [];
    } catch {
      return [];
    }
  });

const agentDir = ({ path }: TranscriptRef): string => join(path.replace(/\.jsonl$/, ""), "subagents");

const agentsOf = (ref: TranscriptRef): AgentUse[] => {
  const dir = agentDir(ref);
  const flows = join(dir, "workflows");
  return [...agentsIn(dir), ...listDir(flows).flatMap((one) => agentsIn(join(flows, one)))];
};

// A background agent can outlast its turn, and what it spends still belongs to the turn that started it.
const of = (key: string): WorkedTurn[] => {
  const ref = refOf(key);
  if (!ref) return [];
  const fold = foldOf(ref);
  const open = fold.open?.messages.size ? fold.open : undefined;
  const rows = [
    ...fold.closed.map((one) => ({ ...one, isOpen: false })),
    ...(open ? [{ ...closedOf({ open, isStopped: !isFinished(open) }), isOpen: true }] : []),
  ].map(({ at, until, ms, isOpen, isStopped, output, newInput, cacheReads, usd, pricedAs }): WorkedTurn => ({
    at,
    until,
    ms,
    isOpen,
    isStopped,
    own: output,
    agents: 0,
    agentTokens: 0,
    newInput,
    cacheReads,
    usd,
    ...(pricedAs ? { pricedAs } : {}),
  }));
  const startedIn = (at: number): WorkedTurn | undefined => rows.findLast((row) => row.at <= at);
  for (const agent of agentsOf(ref)) {
    const row = startedIn(agent.at);
    if (!row) continue;
    row.agents += 1;
    row.agentTokens += agent.output;
    row.newInput += agent.newInput;
    row.cacheReads += agent.cacheReads;
    row.usd += agent.usd;
    if (agent.pricedAs) row.pricedAs ??= agent.pricedAs;
  }
  return rows;
};

const totalOf = (key: string): number => {
  let usd = 0;
  for (const row of of(key)) usd += row.usd;
  return usd;
};

const placeOf = (key: string): { branch?: string; request?: TurnRequest } => {
  const ref = refOf(key);
  if (!ref) return {};
  const { branch, request } = foldOf(ref);
  const isItsBranch = !!request && request.branch === branch;
  return {
    ...(branch ? { branch } : {}),
    ...(isItsBranch ? { request: { label: request.label, url: request.url } } : {}),
  };
};

const spentBy = (key: string): Map<string, number> => {
  const ref = refOf(key);
  return new Map(ref ? agentsOf(ref).map((one) => [one.id, one.output]) : []);
};

const metaOf = (key: string, id: string): { agentType?: string; description?: string } => {
  const ref = refOf(key);
  if (!ref) return {};
  try {
    return JSON.parse(readTextSafe(join(agentDir(ref), `agent-${id}.meta.json`)) ?? "{}");
  } catch {
    return {};
  }
};

const sessionIdOf = (key: string): string | undefined => refOf(key)?.id;

export const Worked = { metaOf, of, placeOf, sessionIdOf, spentBy, totalOf };
