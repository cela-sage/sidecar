export type ToolCall =
  | { kind: "read"; path: string; from?: number; to?: number }
  | { kind: "edit"; path: string }
  | { kind: "run"; command: string };

/** Whom or what a call of Sidecar's own tools is for, as the agent wrote it. */
export interface ToolAim {
  kind: "agent" | "place" | "project";
  of: string;
  isLead?: true;
}

export interface PickedElement {
  tag: string;
  label?: string;
  text?: string;
  path?: string;
  picture?: string;
}

export interface DiffHunk {
  oldStart: number;
  newStart: number;
  lines: string[];
}

export interface ToolDiff {
  add: number;
  del: number;
  hunks: DiffHunk[];
  isClipped?: true;
}
