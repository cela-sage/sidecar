import type { Memory, Person, Seat } from "../../../shared/types/conversation/status.ts";
import type { Role } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Acts } from "../../../shared/utils/tool/act.ts";
import { RememberTool } from "../../../shared/utils/tool/memory.ts";
import { Moves } from "../conversation/list/move.ts";
import { Seating } from "../team/seating.ts";
import { People } from "./people.ts";

export interface Fix extends Omit<Memory, "as"> {
  by: string;
  where?: string;
}

export interface FixesTold {
  fixes: readonly Fix[];
  key: string;
  seat: Pick<Seat, "project" | "role">;
}

interface Level {
  yes: string;
  write: string;
}

const MOST = 30;

const KEEP =
  "Where that shows how they want things done, keep it as a `fix` with your `remember` tool. A typo, a new fact or a change of plan is none.";

const WRITE = "add it with `sidecar rule` to the rule of the lowest level that holds everybody it happened to";
const TEAM = "Yes, for all of <your team>";

const LEVELS: Record<Role, Level> = {
  EA: { yes: "Yes, everywhere", write: "put it on their profile with `sidecar profile propose`" },
  OA: { yes: TEAM, write: "`relay` it to who gave you the job" },
  PL: { yes: "Yes, for all of <your project>", write: WRITE },
  DL: { yes: "Yes, for all of <your domain>", write: WRITE },
  AL: { yes: TEAM, write: WRITE },
  IC: { yes: TEAM, write: "`relay` it to your lead, who adds it to the rule" },
};

const seatOf = ({ key, career }: Person, seats: Map<string, Seat>): Seat | undefined =>
  seats.get(key) ?? career.at(-1)?.seat;

const before = (key: string, project?: string): Fix[] => {
  const seats = Seating.all();
  return People.ever()
    .map((person) => ({ ...person, seat: seatOf(person, seats) }))
    .filter((one) => (project ? one.seat?.project === project : one.key === key))
    .flatMap(({ key: by, memory, seat }) =>
      memory
        .filter(({ as }) => as === "fix")
        .map((line) => ({ ...line, by, ...filled({ where: seat?.team ?? seat?.domain }) })),
    )
    .toSorted((one, two) => Date.parse(one.at) - Date.parse(two.at))
    .slice(-MOST);
};

const lineOf = ({ by, where, text, source, at }: Fix, key: string): string => {
  const who = by === key ? "you" : `\`${by}\`${where ? ` in ${where}` : ""}`;
  return `- ${who}, ${at.slice(0, 10)}: ${text} (${source})`;
};

const askOf = ({ yes, write }: Level): string =>
  `Where yours is the same kind as one of these, they had to say it twice. Ask them once, in this turn, whether it always holds. Say in a line that it came back, show both times, in a \`diff\` fence each where you have the lines, and \`ask\` “Always <the rule in a few words>?” with “${yes}”, “Only you, <your name>” and “No, just these”, each saying what it changes.
- After the first, ${write}.
- After the second, keep it as a \`lesson\`.
- After the third, keep “<the rule>: just those times, don't ask again” as a \`fix\`.
Where none is the same kind, or a rule, a lesson or a line above settles it already, ask nothing and say nothing about it.`;

const textOf = ({ fixes, key, seat: { project, role } }: FixesTold): string =>
  [
    `What they corrected before${project ? ` in ${project}` : ""}:\n${fixes.map((fix) => lineOf(fix, key)).join("\n")}`,
    askOf(LEVELS[role]),
  ].join("\n\n");

const toldBefore = (given: string): string | undefined => {
  const key = Moves.latest(given);
  const seat = Seating.of(key);
  const fixes = seat ? before(key, seat.project) : [];
  return seat && fixes.length ? textOf({ fixes, key, seat }) : undefined;
};

const isKeptBy = (key: string): boolean => {
  const seat = Seating.of(key);
  return !!seat && RememberTool.acts.remember.seats.some((one) => one === Acts.seatOf(seat));
};

export const Fixes = { KEEP, isKeptBy, textOf, toldBefore };
