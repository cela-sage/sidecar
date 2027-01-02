import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { Role } from "../../../shared/types/workstream/state.ts";
import { oneLine } from "../../../shared/utils/text.ts";

type Tag = "choices" | "promised";

/** What a summary says to keep for good, where a list it never wrote is missing and not empty. */
export type SummaryKept = Partial<Record<Tag, string[]>>;

const MOST = 12;
const BULLET = /^(?:[-*•]|\d+[.)])\s+/;
const NOTHING = /^\W*(?:none|nothing|empty)\W*$/i;
const MARKS = /^[ \t]*<\/?(?:choices|promised)>[ \t]*\n?/gm;

const PROMISED =
  "`<promised>` and `</promised>` around one line for each thing you said you would do and have not done yet.";

const choicesOf = (what: string): string =>
  `\`<choices>\` and \`</choices>\` around one line for ${what}. Sidecar keeps these lines and starts whoever sits in your seat with them, so each reads on its own: \`- <what was chosen>, <because and why in the words of who chose it, or "no reason given">, not <what was ruled out> (<who chose it: the user, or the agent's name, yours too>)\`. Write 10 at most, those that still matter in a month, and only what was really said or pressed. One your \`<seat-choices>\` holds already stays out, unless it changed, and then the line says what it replaces.`;

// Claude Code's own prompt asks for nine detailed sections and every message the user ever sent, so a lead's summary grows each time.
const openOnly = (
  choices: string,
  own: string,
): string => `Write a short summary in place of the nine sections and of every word above on how detailed it has to be: these headings alone, one line per item, 900 words at most. Where the user asked just above to keep something, keep that too.

1. Still holds: each standing rule, limit and permission the user gave, word for word, what must not be read, sent or done, and each decision that open work rests on.
2. Waiting on the user: each question, pick or approval still open, with its ticket, link or path.
3. In progress: each open piece of work, with who has it, its slug, key, branch or PR, where it stands, what was checked and what it showed, and what comes next. Also whatever still runs or is due later.
4. Promised: ${PROMISED}
5. Choices: ${choicesOf(choices)}
6. Now: the user's last message word for word, what you were doing and the next step.

Leave out finished work, settled questions, the list of the user's past messages, code and what files hold. For what a ticket, a channel or a file tells again, write its slug or path. Of an earlier summary, keep what still holds or is still open, and drop the rest. A heading with nothing under it goes too, but for Promised and Choices, whose two tags stay with nothing between them.

${own}`;

const THEIRS = "each choice the user made since the last summary, and each thing they allow or forbid from now on";

const BY_ROLE: Record<Role, string> = {
  EA: openOnly(`${THEIRS}, in any project`, "Drop raw command output."),
  PL: openOnly(THEIRS, "Drop what `sidecar brief` printed, since it is always read again live."),
  OA: "Keep the job it was given, what the user added to it, the messages and files sent so far, and open questions; drop raw file dumps.",
  DL: openOnly(
    "each choice on what to build made since the last summary, yours or the user's",
    "Keep which team owns what and each open escalation. Drop closed tickets and raw command output.",
  ),
  AL: `Keep the active ticket slug, what you and each Individual Contributor are building, worktree branches, and blockers; drop raw command output and finished work.

After the last section add two more, each with its two tags even when nothing stands between them.

- Promised: ${PROMISED}
- Choices: ${choicesOf("each choice on how it is built made since the last summary, your team's or the user's")}`,
  IC: "Keep the active task, edited files, decisions made, and open blockers; drop raw build logs and exploratory file reads.",
};

const of = (seat?: Pick<Seat, "role">): string | undefined => seat && BY_ROLE[seat.role];

// A heading may name both tags before the list they hold, so the last pair is the list.
const linesIn = (summary: string, tag: Tag): string[] | undefined =>
  [...summary.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))]
    .at(-1)?.[1]
    ?.split("\n")
    .map((line) => oneLine(line).replace(BULLET, ""))
    .filter((line) => line && !NOTHING.test(line))
    .slice(0, MOST);

const keptIn = (summary: string): SummaryKept => ({
  choices: linesIn(summary, "choices"),
  promised: linesIn(summary, "promised"),
});

const unmarked = (summary: string): string => summary.replace(MARKS, "");

export const CompactionRules = { keptIn, of, unmarked };
