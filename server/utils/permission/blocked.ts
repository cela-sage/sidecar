import { createHash } from "node:crypto";
import { orderBy } from "es-toolkit";
import z from "zod";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { BlockedState, type BlockedRow } from "../../../shared/types/permission.ts";
import type { Delivery } from "../../../shared/types/conversation/status.ts";
import { BlockedWords } from "../../../shared/utils/permission.ts";
import { cwdOf } from "../file/tree.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { Moves } from "../conversation/list/move.ts";
import { liveEntries } from "../conversation/list/registry.ts";
import { Seating } from "../team/seating.ts";

export interface BlockedHeard {
  key: string;
  tool: string;
  input: unknown;
  reason: string;
}

interface Blocks {
  inRow: number;
  total: number;
}

const KIND = "blocked";
const KEPT_MS = 30 * 24 * 60 * 60 * 1000;
const RETRY = "sidecar-blocked-retry";
const IN_A_ROW = 3;
const IN_ALL = 20;
const FALLS_BACK = "so now it asks you. Allow once runs this with no classifier.";

const blocks = new Map<string, Blocks>();

const Row = z.object({
  id: z.string(),
  key: z.string(),
  tool: z.string().optional(),
  what: z.string(),
  command: z.string(),
  reason: z.string(),
  at: z.number(),
  state: z.enum(BlockedState),
}) satisfies z.ZodType<BlockedRow>;

const stored = (): BlockedRow[] => {
  const now = Date.now();
  const rows = Documents.all(KIND, Row).map(({ value }) => value);
  for (const old of rows.filter((row) => now - row.at >= KEPT_MS)) Documents.drop(KIND, old.id);
  return rows.filter((row) => now - row.at < KEPT_MS);
};

const changed = (): void => Events.publish({ topic: "blocked.changed", key: "", data: {} });

const save = (row: BlockedRow): void => {
  Documents.put({ kind: KIND, key: row.id, value: row, at: row.at });
  changed();
};

const idOf = (key: string, command: string): string =>
  createHash("sha256")
    .update(`${Moves.latest(key)}\n${command}`)
    .digest("hex")
    .slice(0, 16);

const list = (): BlockedRow[] => {
  const entries = liveEntries();
  const seats = Seating.all();
  const rows = stored()
    .map((row) => ({ ...row, key: Moves.latest(row.key) }))
    .filter(({ key }) => seats.has(key))
    .map((row) => (cwdOf(row.key, entries) ? row : { ...row, isGone: true }));
  return orderBy(rows, ["at"], ["desc"]);
};

const blocksOf = (key: string): Blocks => blocks.get(key) ?? { inRow: 0, total: 0 };

// The block that trips the fallback fires no PermissionDenied of its own, and the prompt carries no count.
const fallbackLine = (key: string): string | undefined => {
  const { inRow, total } = blocksOf(key);
  if (inRow + 1 >= IN_A_ROW) return `Auto mode blocked ${inRow + 1} in a row, ${FALLS_BACK}`;
  return total + 1 >= IN_ALL ? `Auto mode blocked ${total + 1} in this session, ${FALLS_BACK}` : undefined;
};

const heard = ({ key, tool, input, reason }: BlockedHeard): BlockedRow => {
  const command = BlockedWords.callOf(tool, input);
  const what = BlockedWords.aimOf(input) ?? command;
  const { inRow, total } = blocksOf(key);
  blocks.set(key, { inRow: inRow + 1, total: total + 1 });
  const id = idOf(key, command);
  const before = Documents.get({ kind: KIND, key: id, schema: Row });
  const state = before && before.state !== "blocked" ? "refused" : "blocked";
  const row = { id, key, tool, what, command, reason, at: Date.now(), state } satisfies BlockedRow;
  save(row);
  return row;
};

const ran = (key: string, command: string): string => {
  if (blocks.has(key)) blocks.set(key, { ...blocksOf(key), inRow: 0 });
  const id = idOf(key, command);
  if (Documents.drop(KIND, id)) changed();
  return id;
};

const moved = (id: string, state: BlockedState): void => {
  const row = Documents.get({ kind: KIND, key: id, schema: Row });
  if (row) save({ ...row, state });
};

// The row moves before the send, because the conversation answers with where its retry stands, and that answer must land last.
const approve = async (id: string): Promise<Delivery> => {
  const row = Documents.get({ kind: KIND, key: id, schema: Row });
  if (!row) return { delivered: false, reason: "refused-by-inbox" };
  moved(id, "retrying");
  const text = JSON.stringify({ do: "command", name: RETRY, args: BlockedWords.grant(row.command) });
  const sent = await deliver({ key: Moves.latest(row.key), text });
  if (!sent.delivered) moved(id, row.state);
  return sent;
};

const dismiss = (id: string): void => {
  if (Documents.drop(KIND, id)) changed();
};

export interface BlockedFollowOptions {
  key: string;
  words: string;
  state: "approved" | "retrying";
}

const follow = ({ key, words, state }: BlockedFollowOptions): void => {
  const command = BlockedWords.commandOf(words);
  if (command) moved(idOf(key, command), state);
};

// A retry the model let go leaves no block and no run, so the turn's end is what stops it reading as still retrying.
const settled = (key: string): void => {
  const latest = Moves.latest(key);
  for (const row of stored().filter((one) => one.state === "retrying" && Moves.latest(one.key) === latest))
    save({ ...row, state: "letgo" });
};

export const Blocked = { approve, dismiss, fallbackLine, follow, heard, list, ran, settled };
