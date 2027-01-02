import z from "zod";
import type { ReviewFile } from "../review.ts";

export type GitKind = "A" | "D" | "M" | "R" | "U";

export const GitScope = ["work", "against"] as const;
export type GitScope = (typeof GitScope)[number];

export interface GitChange {
  path: string;
  kind: GitKind;
  from?: string;
}

export type GitBox = "on" | "off" | "mix";

export interface GitWorkChange extends GitChange {
  box: GitBox;
}

const Lines = z.array(z.number().int().nonnegative());

/** Lines of a change, counted from 0: `old` in the commit before it, `new` in the file as it is now. */
export const GitRows = z.object({ new: Lines, old: Lines });
export type GitRows = z.infer<typeof GitRows>;

export interface GitFilePick {
  stamp: string;
  staged: GitRows;
  isWhole: boolean;
  hunkCommand: string;
}

export interface GitTurnFile extends GitChange {
  box: GitBox;
  rows?: GitRows;
}

export interface GitTurnGroup {
  turn: number;
  label: string;
  box: GitBox;
  files: GitTurnFile[];
}

export type GitDiff = ({ file: ReviewFile; pick?: GitFilePick } | { reason: "binary" | "too-large" }) & {
  restoreCommand?: string;
};
