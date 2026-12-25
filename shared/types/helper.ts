/** `waiting` is one that stopped before its job was done, so only the user's words or a way home move it on. */
export const HelperPhase = ["working", "waiting", "done", "home"] as const;
export type HelperPhase = (typeof HelperPhase)[number];

/** One long job a little Chief of Staff does, in its own thread of Chief of Staff's room. */
export interface Helper {
  /** The post its thread hangs on. */
  id: string;
  room: string;
  project: string;
  title: string;
  /** Every conversation that worked on it, with the one on it now last. */
  keys: string[];
  phase: HelperPhase;
  startedAt: string;
  doneAt?: string;
}
