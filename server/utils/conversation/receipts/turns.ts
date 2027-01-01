import { join } from "node:path";
import { maxBy, sortBy, union } from "es-toolkit";
import { listDir, readJsonRecord, stemOf } from "../../../../lib/file.ts";
import { Json } from "../../../../lib/json.ts";
import type { ReceiptsSlice, TurnReceipt } from "../../../../shared/types/conversation/receipts.ts";
import { projectsHome } from "../list/paths.ts";
import { transcriptOf, type TranscriptRef } from "../list/transcripts.ts";
import type { FileTouch, Spawn, TurnEvent } from "./call.ts";
import { Walk, type Walked } from "./walk.ts";

export interface ParsedTurn {
  receipt: TurnReceipt;
  touches: FileTouch[];
}

interface ReceiptsQuery {
  key: string;
  afterTurn?: number;
}

type WalkFile = (path: string) => Walked;

interface AgentFile {
  dir: string;
  file: string;
  spawns: Map<string, Spawn>;
}

interface Assembling extends Pick<Walked, "boundaries" | "events"> {
  lastOwn: number;
}

interface SubagentWalk {
  spawns: Map<string, Spawn>;
  walk: WalkFile;
}

const blank = (receipt: Pick<TurnReceipt, "turn" | "at" | "prompt">): ParsedTurn => ({
  receipt: { ...receipt, read: [], wrote: [], deleted: [], ran: [] },
  touches: [],
});

const addOnce = (list: string[], value: string): void => {
  if (!list.includes(value)) list.push(value);
};

const creditOf = (event: TurnEvent): string => (event.kind === "spawn" ? event.agent : event.by);

const add = ({ receipt, touches }: ParsedTurn, event: TurnEvent): void => {
  const who = creditOf(event);
  if (who) receipt.by = union(receipt.by ?? [], [who]);
  if (event.kind === "read") addOnce(receipt.read, event.path);
  else if (event.kind === "ran") receipt.ran.push(event.ran);
  else if (event.kind === "touch") {
    addOnce(event.touch.kind === "delete" ? receipt.deleted : receipt.wrote, event.touch.path);
    touches.push(event.touch);
  } else {
    const command = `spawned ${event.agent}`;
    if (!receipt.ran.some((one) => one.command === command))
      receipt.ran.push({ command, description: event.description });
  }
};

// Bucketed by time, not parentage, since `by` names the agent, and agent work after the session went quiet gets an open turn of its own.
const assemble = ({ boundaries, events, lastOwn }: Assembling): ParsedTurn[] => {
  const turns = boundaries.map(({ at, prompt }, index) => blank({ turn: index + 1, at, prompt }));
  const open = blank({ turn: turns.length + 1, at: lastOwn });
  let cursor = 0;
  for (const event of events) {
    while ((boundaries[cursor + 1]?.at ?? Infinity) <= event.at) cursor++;
    const turn = event.by && event.at > lastOwn ? open : turns[cursor];
    if (turn) add(turn, event);
  }
  return open.receipt.by ? [...turns, open] : turns;
};

const agentName = ({ dir, file, spawns }: AgentFile): string => {
  const id = stemOf(file);
  const meta = readJsonRecord(join(dir, `${id}.meta.json`));
  return (
    Json.text(meta?.name) ??
    spawns.get(Json.text(meta?.toolUseId) ?? "")?.agent ??
    Json.text(meta?.agentType) ??
    (id.replace(/^agent-/, "") || "agent")
  );
};

const creditTo = (event: TurnEvent, by: string): TurnEvent =>
  event.kind === "touch" ? { ...event, by, touch: { ...event.touch, by } } : { ...event, by };

const subagentEvents = (ref: TranscriptRef, { spawns, walk }: SubagentWalk): TurnEvent[] => {
  const dir = join(projectsHome(), ref.slug, ref.id, "subagents");
  return listDir(dir)
    .filter((file) => file.endsWith(".jsonl"))
    .flatMap((file) => {
      const name = agentName({ dir, file, spawns });
      return walk(join(dir, file)).events.map((event) => creditTo(event, name));
    });
};

const parsedOf = (ref: TranscriptRef, walk: WalkFile = Walk.of): ParsedTurn[] => {
  const { boundaries, events: own, spawns } = walk(ref.path);
  if (!boundaries.length) return [];
  const lastOwn = maxBy(own, ({ at }) => at)?.at ?? 0;
  return assemble({ boundaries, events: sortBy([...own, ...subagentEvents(ref, { spawns, walk })], ["at"]), lastOwn });
};

const turnsOf = (key: string): ParsedTurn[] => {
  const ref = transcriptOf(key);
  return ref ? parsedOf(ref) : [];
};

/** The turns with the files they touched, without what those held or what was run. */
const touchedOf = (key: string): ParsedTurn[] => {
  const ref = transcriptOf(key);
  return ref ? parsedOf(ref, Walk.touched) : [];
};

const of = ({ key, afterTurn = 0 }: ReceiptsQuery): ReceiptsSlice => {
  const ref = transcriptOf(key);
  if (!ref) return { turns: [], offset: 0 };
  const turns = parsedOf(ref).map((one) => one.receipt);
  return { turns: turns.filter((one) => one.turn > afterTurn), offset: ref.size };
};

export const Receipts = { of, touchedOf, turnsOf };
