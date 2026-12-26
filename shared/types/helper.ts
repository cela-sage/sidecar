export const HelperPhase = ["working", "waiting", "done", "home"] as const;
export type HelperPhase = (typeof HelperPhase)[number];

export interface Helper {
  id: string;
  room: string;
  project?: string;
  title: string;
  keys: string[];
  phase: HelperPhase;
  runs?: string;
  startedAt: string;
  doneAt?: string;
}
