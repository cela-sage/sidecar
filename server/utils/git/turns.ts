import { join } from "node:path";
import { orderBy } from "es-toolkit";
import type { GitBox, GitRows, GitTurnFile, GitTurnGroup, GitWorkChange } from "../../../shared/types/git/change.ts";
import { Lines } from "../../../shared/utils/lines.ts";
import type { ParsedTurn } from "../conversation/receipts/turns.ts";
import { Stage } from "./change/stage.ts";

export interface GitTurnsOptions {
  root: string;
  turns: ParsedTurn[];
  work: GitWorkChange[];
}

interface Who {
  added: Map<string, number>;
  removed: Map<string, number>;
  last: number;
}

const OUTSIDE = 0;
const PROMPT_CHARS = 60;

const who = (turns: ParsedTurn[], path: string): Who => {
  const out: Who = { added: new Map(), last: OUTSIDE, removed: new Map() };
  for (const { receipt, touches } of turns) {
    for (const touch of touches) {
      if (touch.path !== path) continue;
      out.last = receipt.turn;
      const note = (map: Map<string, number>, text?: string): void => {
        for (const line of Lines.split(text ?? "")) map.set(line, receipt.turn);
      };
      note(out.added, touch.edit ? touch.edit.new : touch.content);
      note(out.removed, touch.edit ? touch.edit.old : touch.prior);
    }
  }
  return out;
};

const boxOfRows = (rows: GitRows, staged: GitRows): GitBox => {
  const all = [
    ...rows.old.map((line) => staged.old.includes(line)),
    ...rows.new.map((line) => staged.new.includes(line)),
  ];
  if (all.every(Boolean)) return "on";
  return all.some(Boolean) ? "mix" : "off";
};

const boxOfFiles = (files: GitTurnFile[]): GitBox => {
  if (files.every((one) => one.box === "on")) return "on";
  return files.some((one) => one.box !== "off") ? "mix" : "off";
};

const labelOf = (turns: ParsedTurn[], turn: number): string => {
  if (turn === OUTSIDE) return "Not from this conversation";
  const prompt = turns.find((one) => one.receipt.turn === turn)?.receipt.prompt ?? "";
  const line = prompt.trim().split("\n")[0]?.slice(0, PROMPT_CHARS) ?? "";
  return line ? `Turn ${turn} · ${line}` : `Turn ${turn}`;
};

const of = async ({ root, turns, work }: GitTurnsOptions): Promise<GitTurnGroup[]> => {
  const byTurn = new Map<number, GitTurnFile[]>();
  const add = (turn: number, file: GitTurnFile): void => void byTurn.set(turn, [...(byTurn.get(turn) ?? []), file]);
  for (const row of work) {
    const from = who(turns, join(root, row.path));
    const base = { from: row.from, kind: row.kind, path: row.path };
    const sides = row.kind === "U" ? undefined : await Stage.sidesOf({ from: row.from, path: row.path, root });
    const headLines = Lines.split(sides?.head ?? "");
    const diskLines = Lines.split(sides?.disk ?? "");
    const changes = sides ? Lines.changes(headLines, diskLines) : [];
    if (!sides || !changes.length) {
      add(from.last, { ...base, box: row.box });
      continue;
    }
    const staged = Stage.stagedRows(sides, changes);
    const perTurn = new Map<number, GitRows>();
    const take = (turn: number): GitRows => {
      const rows = perTurn.get(turn) ?? { new: [], old: [] };
      perTurn.set(turn, rows);
      return rows;
    };
    for (const change of changes) {
      const height = Math.max(change.oldEnd - change.oldStart, change.newEnd - change.newStart);
      for (let at = 0; at < height; at++) {
        const old = change.oldStart + at < change.oldEnd ? change.oldStart + at : -1;
        const line = change.newStart + at < change.newEnd ? change.newStart + at : -1;
        const turn =
          (line >= 0 ? from.added.get(diskLines[line] ?? "") : undefined) ??
          (old >= 0 ? from.removed.get(headLines[old] ?? "") : undefined) ??
          OUTSIDE;
        const rows = take(turn);
        if (old >= 0) rows.old.push(old);
        if (line >= 0) rows.new.push(line);
      }
    }
    for (const [turn, rows] of perTurn) add(turn, { ...base, box: boxOfRows(rows, staged), rows });
  }
  const newestFirst = orderBy([...byTurn], [([turn]) => turn !== OUTSIDE, ([turn]) => turn], ["desc", "desc"]);
  return newestFirst.map(([turn, files]) => ({ box: boxOfFiles(files), files, label: labelOf(turns, turn), turn }));
};

export const TurnGroups = { of };
