import type { LeadStart } from "~/stores/project/creation";
import type { DraftText } from "~/utils/project";

/** What Chief of Staff's chat about a project starts with, which is the talk that set the project up. */
export interface FirstStatus {
  leads: Pick<LeadStart, "lead" | "slug" | "state">[];
  talk: DraftText[];
  /** The conversation it is the start of, once the user has said a first word in it. One started afresh later starts empty. */
  key?: string;
}
