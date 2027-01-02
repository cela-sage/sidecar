export interface GitLaneRow {
  parents: string[];
  sha: string;
}

/** `sha` is the commit a line leads to, and `by` the one it comes from. */
export interface GitLaneLine {
  by: string;
  from: number;
  part: "bottom" | "top" | "whole";
  sha: string;
  to: number;
}

export interface GitLaneSpot {
  at: number;
  lanes: number;
  lines: GitLaneLine[];
}

interface Lane {
  by: string;
  sha: string;
}

type Lanes = (Lane | undefined)[];

const freeLane = (lanes: Lanes, taken: number): number => {
  const at = lanes.findIndex((one, index) => !one && index !== taken);
  return at >= 0 ? at : lanes.length;
};

/** With a `trunk` its commits keep the first lane, and a branch keeps its own down to where it left. */
const of = (rows: GitLaneRow[], trunk?: string): GitLaneSpot[] => {
  const lanes: Lanes = trunk ? [{ by: "", sha: trunk }] : [];
  return rows.map(({ parents, sha }) => {
    const expected = lanes.findIndex((one) => one?.sha === sha);
    const at = expected >= 0 ? expected : freeLane(lanes, -1);
    const lines: GitLaneLine[] = [];
    for (const [lane, one] of lanes.entries()) {
      if (!one) continue;
      const isHere = one.sha === sha;
      if (one.by) lines.push({ ...one, from: lane, part: isHere ? "top" : "whole", to: isHere ? at : lane });
      if (isHere) lanes[lane] = undefined;
    }
    for (const [index, parent] of parents.entries()) {
      const known = trunk && !index ? -1 : lanes.findIndex((one) => one?.sha === parent);
      const isStraight = !index && known < 0;
      const other = known >= 0 ? known : freeLane(lanes, at);
      const to = isStraight ? at : other;
      const held = lanes[to];
      lanes[to] = held?.by ? held : { by: index ? parent : sha, sha: parent };
      lines.push({ by: index ? parent : sha, from: at, part: "bottom", sha: parent, to });
    }
    while (lanes.length && !lanes.at(-1)) lanes.pop();
    return { at, lanes: Math.max(lanes.length, at + 1), lines };
  });
};

export const GitLanes = { of };
