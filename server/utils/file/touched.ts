import { createHash } from "node:crypto";
import { statSync } from "node:fs";
import type { FileAction, FileContent, FileSave, SessionFile, SessionFiles } from "../../../shared/types/file.ts";
import { readTextSafe } from "../../../lib/file.ts";
import { Receipts } from "../conversation/receipts/turns.ts";

const MAX_BYTES = 4 * 1024 * 1024;

// A change outranks a read in the same turn, so the dot says what mattered last.
const WEIGHT: Record<FileAction, number> = { read: 0, edit: 1, delete: 2 };

export interface SessionFileMarkOptions {
  row: SessionFile;
  turn: number;
  action: FileAction;
}

const mark = ({ row, turn, action }: SessionFileMarkOptions): void => {
  if (turn > row.lastTurn || (turn === row.lastTurn && WEIGHT[action] > WEIGHT[row.lastAction])) {
    row.lastTurn = turn;
    row.lastAction = action;
  }
};

export const filesOf = ({ key }: { key: string }): SessionFiles => {
  const rows = new Map<string, SessionFile>();
  const rowOf = (path: string): SessionFile => {
    const known = rows.get(path);
    if (known) return known;
    const row: SessionFile = { path, group: "interacted", reads: 0, edits: 0, lastTurn: 0, lastAction: "read" };
    rows.set(path, row);
    return row;
  };
  for (const { receipt, touches } of Receipts.turnsOf(key)) {
    for (const path of receipt.read) {
      const row = rowOf(path);
      row.reads++;
      mark({ row, turn: receipt.turn, action: "read" });
    }
    for (const touch of touches) {
      const row = rowOf(touch.path);
      if (touch.created) row.group = "produced";
      if (touch.kind !== "delete") row.edits++;
      mark({ row, turn: receipt.turn, action: touch.kind === "delete" ? "delete" : "edit" });
    }
  }
  const files = [...rows.values()].sort((a, b) => b.lastTurn - a.lastTurn || a.path.localeCompare(b.path));
  return { key, files };
};

export const hashOf = (text: string): string => {
  return createHash("sha1").update(text).digest("hex");
};

export const readDisk = (path: string): FileContent => {
  let size: number;
  try {
    size = statSync(path).size;
  } catch {
    return { path, reason: "missing" };
  }
  if (size > MAX_BYTES) return { path, reason: "too-large" };
  const text = readTextSafe(path) ?? "";
  return text.includes("\u0000") ? { path, reason: "binary" } : { path, text, hash: hashOf(text) };
};

// Only over the text the editor opened, so a turn that changed the file in the meantime is never clobbered.
export const refusalOf = ({
  path,
  base,
}: {
  path: string;
  base: string;
}): Extract<FileSave, { saved: false }> | undefined => {
  const now = readDisk(path);
  if (!("text" in now)) return { saved: false, reason: now.reason };
  return now.hash === base ? undefined : { saved: false, reason: "changed-on-disk" };
};
