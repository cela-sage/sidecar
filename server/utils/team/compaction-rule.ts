import type { CompactionRule } from "../../../shared/types/usage.ts";
import type { Role } from "../../../shared/types/workstream/state.ts";
import { Seating } from "./seating.ts";
import { Seats } from "./seats.ts";

const QA =
  "Keep the ticket slug, checked Done when criteria, saved receipt paths, and open failures or blockers; drop raw log dumps.";

const BY_ROLE: Record<Role, string> = {
  EA: "Keep active items waiting on the user and unresolved threads; drop old brief dumps since sidecar brief is always re-read live.",
  OA: "Keep the job it was given, what the user added to it, the messages and files sent so far, and open questions; drop raw file dumps.",
  DL: "Keep active ticket slugs, team ownership, open escalations, and user decisions; drop closed tickets and raw CLI output.",
  SL: "Keep the active ticket slug, touched screens and flows, open design decisions, and project conventions; drop raw file dumps.",
  AL: "Keep the active ticket slug, open board tasks and owners, worktree branches, and blockers; drop raw command output and finished tasks.",
  IC: "Keep the active task, edited files, decisions made, and open blockers; drop raw build logs and exploratory file reads.",
};

const focusOf = (key: string): string | undefined => {
  const seat = Seating.of(key);
  if (seat?.ticket) return QA;
  return seat?.role && BY_ROLE[seat.role];
};

/** When a conversation compacts and what that keeps, for the seat it holds. */
const of = (key: string): CompactionRule => {
  const line = Seats.lineOf(key);
  const focus = focusOf(key);
  return { ...(line ? { line } : {}), ...(focus ? { focus } : {}) };
};

export const CompactionRules = { of };
