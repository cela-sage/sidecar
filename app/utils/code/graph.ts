import type { CodeBranch, CodeLogRow } from "~~/shared/types/code";
import { GitLanes, type GitLaneLine } from "../git/lanes.ts";

export type CodeLine =
  | { kind: "commit"; id: string; row: CodeLogRow; branch?: CodeBranch; isDim?: boolean }
  | { kind: "work"; id: string; branch: CodeBranch };

export interface CodeStroke {
  d: string;
  isDashed: boolean;
  of?: CodeBranch;
}

export interface CodeGraphRow {
  strokes: CodeStroke[];
  width: number;
  x: number;
}

const LANE = 16;
const LEFT = 20;
const HEIGHT = 32;
const MID = HEIGHT / 2;
const BEND = 9;
const WIDEST = 10;

const xOf = (lane: number): number => LEFT + Math.min(lane, WIDEST) * LANE;

const STRAIGHT: Record<GitLaneLine["part"], [number, number]> = {
  bottom: [MID, HEIGHT],
  top: [0, MID],
  whole: [0, HEIGHT],
};

const pathOf = ({ from, part, to }: Pick<GitLaneLine, "from" | "part" | "to">): string => {
  const [x, end] = [xOf(from), xOf(to)];
  const [top, bottom] = STRAIGHT[part];
  if (x === end) return `M${x} ${top}V${bottom}`;
  const side = end < x ? -1 : 1;
  return part === "top"
    ? `M${x} 0V${MID - BEND}Q${x} ${MID} ${x + side * BEND} ${MID}H${end}`
    : `M${x} ${MID}H${end - side * BEND}Q${end} ${MID} ${end} ${MID + BEND}V${HEIGHT}`;
};

const branchOf = (line?: CodeLine): CodeBranch | undefined => (line?.branch?.isMain ? undefined : line?.branch);

const parentsOf = (line: CodeLine): string[] => (line.kind === "commit" ? line.row.parents : [line.branch.sha]);

/** With `isTrunkOnly` main reads as one line, where a PR is one commit, so only its first parent is followed. */
const drawn = (lines: CodeLine[], { isTrunkOnly, trunk }: { isTrunkOnly: boolean; trunk?: string }): CodeGraphRow[] => {
  const byId = new Map(lines.map((one) => [one.id, one]));
  const rows = lines.map((one) => {
    const parents = parentsOf(one);
    const isTrunk = one.kind === "commit" && !one.row.of;
    return { parents: isTrunkOnly && isTrunk ? parents.slice(0, 1) : parents, sha: one.id };
  });
  return GitLanes.of(rows, trunk).map(({ at, lanes, lines: strokes }) => ({
    strokes: strokes.map((one) => {
      const from = byId.get(one.by);
      return { d: pathOf(one), isDashed: from?.kind === "work", of: branchOf(from) };
    }),
    width: xOf(lanes),
    x: xOf(at),
  }));
};

/** Dots with no line, because what a filter leaves are not each other's parents. */
const apart = (lines: CodeLine[]): CodeGraphRow[] => lines.map(() => ({ strokes: [], width: xOf(1), x: xOf(0) }));

export const CodeGraph = { HEIGHT, apart, drawn };
