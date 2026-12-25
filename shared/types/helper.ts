export const HelperPhase = ["working", "done", "home"] as const;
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
