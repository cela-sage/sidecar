import { createHash } from "node:crypto";
import { orderBy } from "es-toolkit";
import z from "zod";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { BlockedState, type BlockedRow } from "../../../shared/types/permission.ts";
import type { Delivery } from "../../../shared/types/conversation/status.ts";
import { BlockedWords } from "../../../shared/utils/permission.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { cwdOf } from "../file/tree.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { Moves } from "../conversation/list/move.ts";
import { liveEntries } from "../conversation/list/registry.ts";

export interface BlockedHeard {
  key: string;
  tool?: string;
  what: string;
  command: string;
  reason: string;
}

const KIND = "blocked";
const KEPT_MS = 30 * 24 * 60 * 60 * 1000;
const RETRY = "sidecar-blocked-retry";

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
  const rows = stored().map((row) => {
    const key = Moves.latest(row.key);
    return { ...row, key, ...(cwdOf(key, entries) ? {} : { isGone: true }) };
  });
  return orderBy(rows, ["at"], ["desc"]);
};

// An approval or a retry that auto mode refuses comes back here as the same row, which stays and says so.
const heard = ({ key, tool, what, command, reason }: BlockedHeard): void => {
  const id = idOf(key, command);
  const before = Documents.get({ kind: KIND, key: id, schema: Row });
  const state = before && before.state !== "blocked" ? "refused" : "blocked";
  save({ id, key, ...filled({ tool }), what, command, reason, at: Date.now(), state });
};

const ran = (key: string, command: string): void => {
  if (Documents.drop(KIND, idOf(key, command))) changed();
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

export const Blocked = { approve, dismiss, follow, heard, list, ran, settled };
