import { createHash } from "node:crypto";
import { createError } from "h3";
import type { GitFilePick, GitRows } from "../../../../shared/types/git/change.ts";
import type { ReviewChange } from "../../../../shared/types/review.ts";
import { Lines } from "../../../../shared/utils/lines.ts";
import { Patch } from "./patch.ts";
import { Texts, type GitContent } from "../texts.ts";
import { Git } from "../../../../lib/git.ts";
import { Steps } from "../step.ts";

export interface GitFileAt {
  root: string;
  path: string;
  from?: string;
}

export interface GitStageRows extends GitFileAt {
  stamp: string;
  rows: GitRows;
  isOn: boolean;
}

export interface GitStageFiles {
  root: string;
  paths: string[];
  isOn: boolean;
  hasHead: boolean;
}

export interface GitPickOptions {
  root: string;
  path: string;
  was?: GitContent;
  now?: GitContent;
  changes: ReviewChange[];
}

export interface GitSides {
  head: string;
  index: string;
  disk: string;
}

const refuse = (statusMessage: string): Error => createError({ statusCode: 409, statusMessage });

const stampOf = ({ disk, head, index }: GitSides): string =>
  createHash("sha1").update(`${head}\0${index}\0${disk}`).digest("hex");

const linesIn = (changes: ReviewChange[], side: "old" | "new"): Set<number> => {
  const out = new Set<number>();
  for (const change of changes) {
    const [from, to] = side === "old" ? [change.oldStart, change.oldEnd] : [change.newStart, change.newEnd];
    for (let at = from; at < to; at++) out.add(at);
  }
  return out;
};

const stagedRows = ({ disk, head, index }: GitSides, changes: ReviewChange[]): GitRows => {
  const headLines = Lines.split(head);
  const indexLines = Lines.split(index);
  const removedFromHead = linesIn(Lines.changes(headLines, indexLines), "old");
  const addedAfterIndex = linesIn(Lines.changes(indexLines, Lines.split(disk)), "new");
  return {
    new: [...linesIn(changes, "new")].filter((line) => !addedAfterIndex.has(line)),
    old: [...linesIn(changes, "old")].filter((line) => removedFromHead.has(line)),
  };
};

export interface StageTakeOptions {
  text?: string;
  isLast: boolean;
  ends: boolean;
}

export interface StageTextForOptions {
  sides: Omit<GitSides, "index">;
  changes: ReviewChange[];
  staged: GitRows;
}

const textFor = ({ sides: { disk, head }, changes, staged }: StageTextForOptions): string => {
  const headLines = Lines.split(head);
  const diskLines = Lines.split(disk);
  const out: string[] = [];
  let endsInNewline = true;
  const take = ({ text, isLast, ends }: StageTakeOptions): void => {
    out.push(text ?? "");
    endsInNewline = isLast ? ends : true;
  };
  const fromHead = (at: number): void =>
    take({ text: headLines[at], isLast: at === headLines.length - 1, ends: head.endsWith("\n") });
  const oldOn = new Set(staged.old);
  const newOn = new Set(staged.new);
  let at = 0;
  for (const change of changes) {
    for (; at < change.oldStart; at++) fromHead(at);
    for (let old = change.oldStart; old < change.oldEnd; old++) if (!oldOn.has(old)) fromHead(old);
    for (let line = change.newStart; line < change.newEnd; line++) {
      if (newOn.has(line))
        take({ text: diskLines[line], isLast: line === diskLines.length - 1, ends: disk.endsWith("\n") });
    }
    at = change.oldEnd;
  }
  for (; at < headLines.length; at++) fromHead(at);
  return out.length ? `${out.join("\n")}${endsInNewline ? "\n" : ""}` : "";
};

const sidesOf = async ({ from, path, root }: GitFileAt): Promise<GitSides | undefined> => {
  const [head, index, disk] = await Promise.all([
    Texts.atSpec(root, `HEAD:${from ?? path}`),
    Texts.atSpec(root, `:${path}`),
    Texts.onDisk(root, path),
  ]);
  return head && index && disk ? { disk: disk.text, head: head.text, index: index.text } : undefined;
};

const pickOf = async ({ changes, now, path, root, was }: GitPickOptions): Promise<GitFilePick | undefined> => {
  if (!was || !now) return undefined;
  const index = await Texts.atSpec(root, `:${path}`);
  if (!index) return undefined;
  const sides = { disk: now.text, head: was.text, index: index.text };
  const staged = stagedRows(sides, changes);
  return {
    hunkCommand: Steps.printed({ args: ["-C", root, "apply", "-R", "--unidiff-zero", "-"] }),
    isWhole: textFor({ sides, changes, staged }) !== index.text,
    stamp: stampOf(sides),
    staged,
  };
};

export interface StageMergedOptions {
  current: number[];
  rows: number[];
  isOn: boolean;
}

const merged = ({ current, rows, isOn }: StageMergedOptions): number[] => {
  const out = new Set(current);
  for (const row of rows) {
    if (isOn) out.add(row);
    else out.delete(row);
  }
  return [...out];
};

export interface StageApplyToIndexOptions {
  root: string;
  path: string;
  before: string;
  after: string;
}

const applyToIndex = async ({ root, path, before, after }: StageApplyToIndexOptions): Promise<void> => {
  const patch = Patch.of({ after, before, path });
  if (!patch) return;
  const applied = await Git.answer({
    args: ["-C", root, "apply", "--cached", "--unidiff-zero", "-"],
    input: patch,
  });
  if (!applied.isOk) throw refuse(applied.stderr.trim() || "git refused the patch.");
};

const setRows = async ({ from, isOn, path, root, rows, stamp }: GitStageRows): Promise<void> => {
  const sides = await sidesOf({ from, path, root });
  if (!sides) throw refuse("That file can only be staged whole.");
  if (stampOf(sides) !== stamp) throw refuse("The file changed since this was shown, so nothing was staged.");
  const changes = Lines.changes(Lines.split(sides.head), Lines.split(sides.disk));
  const staged = stagedRows(sides, changes);
  if (textFor({ sides, changes, staged }) !== sides.index) throw refuse("That file can only be staged whole.");
  const next = {
    new: merged({ current: staged.new, rows: rows.new, isOn }),
    old: merged({ current: staged.old, rows: rows.old, isOn }),
  };
  await applyToIndex({ root, path, before: sides.index, after: textFor({ sides, changes, staged: next }) });
};

const setRowsNow = async (ask: Omit<GitStageRows, "stamp">): Promise<void> => {
  const sides = await sidesOf(ask);
  if (sides) await setRows({ ...ask, stamp: stampOf(sides) });
};

const setFiles = async ({ hasHead, isOn, paths, root }: GitStageFiles): Promise<void> => {
  const unstage = hasHead ? ["restore", "--staged"] : ["rm", "--cached", "-r", "-q"];
  const answer = await Git.answer({
    args: ["-C", root, ...(isOn ? ["add", "-A"] : unstage), "--", ...paths],
  });
  if (!answer.isOk) throw refuse(answer.stderr.trim() || "git refused the change.");
};

export const Stage = { applyToIndex, pickOf, setFiles, setRows, setRowsNow, sidesOf, stagedRows, stampOf, textFor };
