import type { LeadStart } from "~/stores/project/creation";

export interface FirstStatus {
  leads: Pick<LeadStart, "lead" | "slug" | "state">[];
  key?: string;
}
