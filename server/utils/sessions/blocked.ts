import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import * as Events from "../../../lib/sidecar/events.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { BlockedState, type BlockedRow } from "../../../shared/types/blocked.ts";
import type { Delivery } from "../../../shared/types/session.ts";
import { BlockedWords } from "../../../shared/utils/blocked-words.ts";
import { cwdOf } from "../tree/index.ts";
import { deliver } from "./inbox.ts";
import { Moves } from "./moves.ts";

export interface BlockedHeard {
  key: string;
  tool?: string;
  what: string;
  command: string;
  reason: string;
}

const KEPT_MS = 30 * 24 * 60 * 60 * 1000;
const RETRY = "sidecar-blocked-retry";

const Stored = z.array(
  z.object({
    id: z.string(),
    key: z.string(),
    tool: z.string().optional(),
    what: z.string(),
    command: z.string(),
    reason: z.string(),
    at: z.number(),
    state: z.enum(BlockedState),
  }),
);

const file = (): string => join(Sidecar.home(), "blocked.json");

const stored = (): BlockedRow[] => {
  try {
    const now = Date.now();
    return Stored.parse(JSON.parse(readTextSafe(file()) ?? "[]")).filter((row) => now - row.at < KEPT_MS);
  } catch {
    return [];
  }
};

const save = (rows: BlockedRow[]): void => {
  mkdirSync(dirname(file()), { recursive: true });
  writeFileSync(file(), `${JSON.stringify(rows, undefined, 2)}\n`);
  Events.publish({ topic: "blocked.changed", key: "", data: {} });
};

const idOf = (key: string, command: string): string =>
  createHash("sha256")
    .update(`${Moves.latest(key)}\n${command}`)
    .digest("hex")
    .slice(0, 16);

const list = (): BlockedRow[] =>
  stored()
    .map((row) => {
      const key = Moves.latest(row.key);
      return { ...row, key, ...(cwdOf(key) ? {} : { isGone: true }) };
    })
    .toSorted((one, other) => other.at - one.at);

// An approval or a retry that auto mode refuses comes back here as the same row, which stays and says so.
const heard = ({ key, tool, what, command, reason }: BlockedHeard): void => {
  const id = idOf(key, command);
  const rows = stored();
  const before = rows.find((row) => row.id === id);
  const state = before && before.state !== "blocked" ? "refused" : "blocked";
  save([
    ...rows.filter((row) => row !== before),
    { id, key, ...(tool ? { tool } : {}), what, command, reason, at: Date.now(), state },
  ]);
};

const ran = (key: string, command: string): void => {
  const id = idOf(key, command);
  const rows = stored();
  if (rows.some((row) => row.id === id)) save(rows.filter((row) => row.id !== id));
};

const moved = (id: string, state: BlockedState): void =>
  save(stored().map((row) => (row.id === id ? { ...row, state } : row)));

const approve = async (id: string): Promise<Delivery> => {
  const row = stored().find((one) => one.id === id);
  if (!row) return { delivered: false, reason: "refused-by-inbox" };
  const text = JSON.stringify({ do: "tell", text: BlockedWords.grant(row.command) });
  const sent = await deliver({ key: Moves.latest(row.key), text });
  if (sent.delivered) moved(id, "approved");
  return sent;
};

const retry = async (id: string): Promise<Delivery> => {
  const row = stored().find((one) => one.id === id);
  if (!row) return { delivered: false, reason: "refused-by-inbox" };
  const text = JSON.stringify({ do: "command", name: RETRY, args: BlockedWords.grant(row.command) });
  const sent = await deliver({ key: Moves.latest(row.key), text });
  if (sent.delivered) moved(id, "retrying");
  return sent;
};

const dismiss = (id: string): void => save(stored().filter((row) => row.id !== id));

// A retry the model let go leaves no block and no run, so the turn's end is what stops it reading as still retrying.
const settled = (key: string): void => {
  const latest = Moves.latest(key);
  const rows = stored();
  if (!rows.some((row) => row.state === "retrying" && Moves.latest(row.key) === latest)) return;
  save(
    rows.map((row) =>
      row.state === "retrying" && Moves.latest(row.key) === latest ? { ...row, state: "approved" } : row,
    ),
  );
};

export const Blocked = { approve, dismiss, heard, list, ran, retry, settled };
