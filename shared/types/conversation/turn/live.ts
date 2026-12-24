/** A row of the conversation as the mod heard it, in the shape the transcript keeps it in. */
export type LiveEntry = Record<string, unknown>;

/** One block of the reply being written: words so far, or the tool it is about to call. */
export interface LiveBlock {
  kind: "text" | "thinking" | "tool";
  at: number;
  text: string;
  ref?: string;
}

export interface LivePost {
  /** The transcript, which Sidecar reads when a chat opens. */
  path: string;
  entries: LiveEntry[];
  draft: LiveBlock[];
  /** Rows went by that no post carries, so only the transcript has them. */
  hasGap?: true;
  /** The mod has just loaded, so every row from here on is told. */
  isFirst?: true;
}

export interface LiveHeard {
  /** Someone has the chat open, so the draft is worth sending as it grows. */
  isWatched: boolean;
}
