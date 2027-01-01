import type { LiveSession, Seat } from "../../types/conversation/status.ts";
import type { TicketCard } from "../../types/ticket.ts";
import type { ArtifactTask, Role } from "../../types/workstream/state.ts";
import { Seated } from "../seated.ts";

type Home = Pick<ArtifactTask, "domain" | "project" | "team">;

export interface SeatAsked {
  home: Home;
  role: Role;
  sessions: LiveSession[];
}

const HOLDS: Partial<Record<Role, (seat: Seat, home: Home) => boolean>> = {
  AL: (seat, { team }) => !!team && seat.team === team,
  DL: (seat, { domain, project }) => !!domain && seat.project === project && seat.domain === domain,
  PL: (seat, { project }) => seat.project === project,
};

const seated = ({ home, role, sessions }: SeatAsked): LiveSession | undefined =>
  Seated.latestFirst(sessions.filter(({ seat }) => seat.role === role && HOLDS[role]?.(seat, home)))[0];

const of = (home: Home, sessions: LiveSession[]): LiveSession | undefined =>
  seated({ home, role: "AL", sessions }) ?? seated({ home, role: "DL", sessions });

const isHere = ({ archived, presence, seat }: LiveSession): boolean =>
  Seated.isTeamRole(seat) && !Seated.testsOf(seat) && (!archived || presence === "online");

/** Who builds a ticket: whoever does the task it is at, else who it was handed to, else who did one of its tasks last. */
const builder = ({ builder: handed, tasks }: TicketCard, sessions: LiveSession[]): LiveSession | undefined => {
  const at = tasks.filter(({ state }) => state === "now");
  const did = tasks.filter(({ state }) => state !== "now").toReversed();
  const keys = [...at.map(({ who }) => who), handed, ...did.map(({ who }) => who)];
  return keys.flatMap((key) => sessions.find((one) => one.key === key && isHere(one)) ?? [])[0];
};

export const TicketOwner = { builder, of, seated };
