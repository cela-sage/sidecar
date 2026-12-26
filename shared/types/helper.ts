/** `waiting` is one that stopped before its job was done, so only the user's words or a way home move it on. */
export const HelperPhase = ["working", "waiting", "done", "home"] as const;
export type HelperPhase = (typeof HelperPhase)[number];

/** One long job a little one does, in its own thread of the room of whoever split it off. */
export interface Helper {
  /** The post its thread hangs on. */
  id: string;
  room: string;
  /** Left out where Chief of Staff split it off. */
  project?: string;
  title: string;
  /** Every conversation that worked on it, with the one on it now last. */
  keys: string[];
  phase: HelperPhase;
  /** What it started that still runs while its own turn is over, as an order in its words. */
  runs?: string;
  startedAt: string;
  doneAt?: string;
}
