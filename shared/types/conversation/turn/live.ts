export type LiveEntry = Record<string, unknown>;

export interface LiveBlock {
  kind: "text" | "thinking" | "tool";
  at: number;
  text: string;
  ref?: string;
}

export interface LivePost {
  path: string;
  entries: LiveEntry[];
  draft: LiveBlock[];
  hasGap?: true;
  isFirst?: true;
}

export interface LiveHeard {
  isWatched: boolean;
}
