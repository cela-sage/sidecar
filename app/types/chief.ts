import type { LeadStart } from "~/stores/project/creation";

/** What Chief of Staff says the moment a project opens for the first time. */
export interface FirstStatus {
  project: string;
  summary: string;
  at: number;
  leads: Pick<LeadStart, "key" | "lead" | "slug" | "state" | "title">[];
}
