import { clamp } from "es-toolkit";
import type { GitLogRow } from "~~/shared/types/git/log";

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

const freeLane = (lanes: (string | undefined)[], taken: number): number => {
  const at = lanes.findIndex((one, index) => !one && index !== taken);
  return at >= 0 ? at : lanes.length;
};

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
  const lanes: (string | undefined)[] = [];
  return rows.map((row) => {
    const expected = lanes.indexOf(row.sha);
    const at = expected >= 0 ? expected : freeLane(lanes, -1);
    lanes[at] = row.sha;
    const tone = toneOf(row.sha, at);
    const lines: GitGraphLine[] = [];
    if (expected >= 0) lines.push({ tone, x1: xOf(at), x2: xOf(at), y1: 0, y2: MID });
    for (const [lane, sha] of lanes.entries()) {
      if (!sha || lane === at) continue;
      if (sha === row.sha) {
        lines.push({ tone, x1: xOf(lane), x2: xOf(at), y1: 0, y2: MID });
        lanes[lane] = undefined;
        continue;
      }
      lines.push({ tone: toneOf(sha, lane), x1: xOf(lane), x2: xOf(lane), y1: 0, y2: HEIGHT });
    }
    lanes[at] = undefined;
    for (const [index, parent] of row.parents.entries()) {
      const known = lanes.indexOf(parent);
      if (!index && known < 0) {
        lanes[at] = parent;
        lines.push({ tone: toneOf(parent, at), x1: xOf(at), x2: xOf(at), y1: MID, y2: HEIGHT });
        continue;
      }
      const target = known >= 0 ? known : freeLane(lanes, at);
      lanes[target] = parent;
      lines.push({ tone: toneOf(parent, target), x1: xOf(at), x2: xOf(target), y1: MID, y2: HEIGHT });
    }
    while (lanes.length && !lanes[lanes.length - 1]) lanes.pop();
    const used = clamp(lanes.length, at + 1, MAX_LANES);
    return { isHollow: row.isLocal, lines, tone, width: xOf(used), x: xOf(at) };
  });
};

export const GitGraph = { of };
