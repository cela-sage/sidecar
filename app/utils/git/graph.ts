import { clamp } from "es-toolkit";
import type { GitLogRow } from "~~/shared/types/git/log";
import { GitLanes, type GitLaneLine } from "./lanes.ts";

export type GitGraphTone = "ink" | "main" | "side";

export interface GitGraphLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  tone: GitGraphTone;
}

export interface GitGraphRow {
  x: number;
  tone: GitGraphTone;
  isHollow: boolean;
  width: number;
  lines: GitGraphLine[];
}

const LANE = 14;
const LEFT = 10;
const MID = 13;
const HEIGHT = 26;
const MAX_LANES = 8;
const FLAT_WIDTH = 26;

const xOf = (lane: number): number => LEFT + lane * LANE;

const of = (rows: GitLogRow[], isFlat: boolean): GitGraphRow[] => {
  const local = new Set(rows.filter((one) => one.isLocal).map((one) => one.sha));
  const toneOf = (sha: string, lane: number): GitGraphTone => {
    if (local.has(sha)) return "ink";
    return lane ? "side" : "main";
  };
  if (isFlat) {
    return rows.map((row) => ({
      isHollow: row.isLocal,
      lines: [],
      tone: toneOf(row.sha, 0),
      width: FLAT_WIDTH,
      x: xOf(0),
    }));
  }
  const YS: Record<GitLaneLine["part"], [number, number]> = {
    bottom: [MID, HEIGHT],
    top: [0, MID],
    whole: [0, HEIGHT],
  };
  return GitLanes.of(rows).map(({ at, lanes, lines }, index) => {
    const row = rows[index];
    return {
      isHollow: !!row?.isLocal,
      lines: lines.map(({ from, part, sha, to }) => {
        const [y1, y2] = YS[part];
        return { tone: toneOf(sha, to), x1: xOf(from), x2: xOf(to), y1, y2 };
      }),
      tone: toneOf(row?.sha ?? "", at),
      width: xOf(clamp(lanes, at + 1, MAX_LANES)),
      x: xOf(at),
    };
  });
};

export const GitGraph = { of };
