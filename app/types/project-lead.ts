import type { LeadStart } from "~/stores/project/creation";

/** What a Project Lead tells in its first texts. */
export interface FirstStatus {
  leads: Pick<LeadStart, "lead" | "slug" | "state">[];
  /** The conversation it is the start of, once the user has said a first word in it. One started afresh later starts empty. */
  key?: string;
}
