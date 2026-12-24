import type { LiveSession, Seat } from "../../types/conversation/status.ts";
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
  EA: (seat, { project }) => seat.project === project,
};

/** Who holds a lead's seat over a ticket. */
const seated = ({ home, role, sessions }: SeatAsked): LiveSession | undefined =>
  Seated.latestFirst(sessions.filter(({ seat }) => seat?.role === role && HOLDS[role]?.(seat, home)))[0];

/** The agent a ticket is with: its team's lead, or its domain's while no team has it. */
const of = (home: Home, sessions: LiveSession[]): LiveSession | undefined =>
  seated({ home, role: "AL", sessions }) ?? seated({ home, role: "DL", sessions });

export const TicketOwner = { of, seated };
