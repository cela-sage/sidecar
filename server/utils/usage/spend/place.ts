import { isInside } from "../../../../lib/file.ts";
import { Projects } from "../../../../lib/project/store.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Seated } from "../../../../shared/utils/seated.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { Moves } from "../../conversation/list/move.ts";
import { ProjectHome } from "../../project/home.ts";
import { Seating } from "../../team/seating.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { TicketSpans, type TicketSpan } from "../ticket/spans.ts";

export interface SpendPlace {
  project?: string;
  team?: string;
  ticket?: string;
}

export interface Spender {
  conversation: string;
  at: number;
  cwd: string;
}

export type PlaceOf = (spender: Spender) => SpendPlace;

const projectIn = (cwd: string): string | undefined => {
  const folder = ProjectHome.shownFor(cwd);
  return Projects.list().find(({ folders }) => folders.some((one) => isInside(one, folder)))?.key;
};

/** Where a conversation works, by the seat it has now, with the ticket its team had in work at that time. */
const look = (): PlaceOf => {
  const seats = Seating.all();
  const tickets = TaskFiles.all().filter(({ task }) => Workstreams.isTicket(task));
  const latest = Moves.follow();
  const spans = new Map<string, TicketSpan[]>();
  const spansOf = (team: string): TicketSpan[] => {
    const held = spans.get(team) ?? TicketSpans.ofTeam(team, tickets);
    spans.set(team, held);
    return held;
  };
  return ({ at, conversation, cwd }) => {
    const seat = seats.get(latest(conversation));
    if (!seat) return filled({ project: projectIn(cwd) });
    const tested = tickets.find(({ slug }) => slug === Seated.testsOf(seat));
    const built =
      seat.team && Seated.isTeamRole(seat) ? TicketSpans.at(spansOf(seat.team), { at, until: at })?.file : undefined;
    const ticket = tested ?? built;
    return filled({
      project: seat.project ?? projectIn(cwd),
      team: seat.team,
      ticket: ticket?.task.id ?? ticket?.slug,
    });
  };
};

export const SpendPlaces = { look };
