import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { Role } from "../../../shared/types/workstream/state.ts";

const QA =
  "Keep the ticket slug, checked Done when criteria, saved receipt paths, and open failures or blockers; drop raw log dumps.";

// Claude Code's own prompt asks for nine detailed sections and every message the user ever sent, so a lead's summary grows each time.
const openOnly = (
  own: string,
): string => `Write a short summary in place of the nine sections and of every word above on how detailed it has to be: these headings alone, one line per item, 900 words at most. Where the user asked just above to keep something, keep that too.

1. Still holds: each standing rule, limit and permission the user gave, word for word, what must not be read, sent or done, and each decision that open work rests on.
2. Waiting on the user: each question, pick or approval still open, with its ticket, link or path.
3. In progress: each open piece of work, with who has it, its slug, key, branch or PR, where it stands, what was checked and what it showed, and what comes next. Also whatever still runs or is due later.
4. Promised: what you said you would do and have not done yet.
5. Now: the user's last message word for word, what you were doing and the next step.

Leave out finished work, settled questions, the list of the user's past messages, code and what files hold. For what a ticket, a channel or a file tells again, write its slug or path. Of an earlier summary, keep what still holds or is still open, and drop the rest. A heading with nothing under it goes too.

${own}`;

const BY_ROLE: Record<Role, string> = {
  EA: openOnly("Drop raw command output."),
  PL: openOnly("Drop what `sidecar brief` printed, since it is always read again live."),
  OA: "Keep the job it was given, what the user added to it, the messages and files sent so far, and open questions; drop raw file dumps.",
  DL: openOnly("Keep which team owns what and each open escalation. Drop closed tickets and raw command output."),
  AL: "Keep the active ticket slug, what you and each Individual Contributor are building, worktree branches, and blockers; drop raw command output and finished work.",
  IC: "Keep the active task, edited files, decisions made, and open blockers; drop raw build logs and exploratory file reads.",
};

const of = (seat?: Pick<Seat, "role" | "ticket">): string | undefined => {
  if (seat?.ticket) return QA;
  return seat?.role && BY_ROLE[seat.role];
};

export const CompactionRules = { of };
