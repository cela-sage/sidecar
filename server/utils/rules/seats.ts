import type { LiveSession } from "../../../shared/types/session.ts";
import type { Role } from "../../../shared/types/task.ts";
import { DomainSeats, type DomainPlaces } from "../../../shared/utils/domain-seats.ts";
import { Titles, type RoleTitle } from "../../../shared/utils/titles.ts";
import { Members, type Candidate } from "../channels/members.ts";
import { Projects } from "../projects.ts";
import { liveSessions } from "../sessions/index.ts";
import { TeamBoards } from "../sessions/team-boards.ts";
import { TaskFiles } from "../tasks/file.ts";
import { Teams } from "../tasks/teams.ts";

export interface LevelsAsked {
  project: string;
  domains?: { name: string; word?: string }[];
  teams?: { slug: string }[];
}

interface Lead extends Candidate {
  title: RoleTitle;
}

const ROLES: Record<Role, string> = {
  EA: "Executive Assistant",
  DL: "Domain Lead",
  SL: "Solution Lead",
  AL: "Accountable Lead",
  IC: "Individual Contributor",
};

const lineOf = (level: string, seats: Candidate[]): string[] => {
  const held = seats.map(({ session, role }) => [session.agent?.name, ROLES[role]].filter(Boolean).join(", "));
  return held.length ? [`- ${level}: ${held.join("; ")}`] : [];
};

const leadOf = (session: LiveSession, token: string, places: DomainPlaces): Lead[] => {
  if (session.archived && session.presence !== "online") return [];
  const title = session.name ? Titles.parse(session.name) : undefined;
  if (!title || title.token.toLowerCase() !== token || (title.role !== "DL" && title.role !== "SL")) return [];
  const isOnline = session.presence === "online";
  return DomainSeats.isAdrift({ title, isOnline, places }) ? [] : [{ session, role: title.role, title }];
};

const sectionOf = ({ project, domains = [], teams = [] }: LevelsAsked): string[] => {
  const sessions = liveSessions();
  const token = (Projects.named(project)?.token ?? project).toLowerCase();
  const places = TeamBoards.placesOf(project, TaskFiles.all());
  const leads = sessions.flatMap((session) => leadOf(session, token, places));
  const lines = [
    ...lineOf("The project", leads),
    ...domains.flatMap(({ name, word }) =>
      lineOf(`Domain ${name}`, word ? leads.filter(({ title }) => DomainSeats.isSeatedOn(title, word.toLowerCase(), places)) : []),
    ),
    ...teams.flatMap(({ slug }) =>
      lineOf(`Team ${slug}`, Members.derive({ sessions, slug, isTeam: true }).filter(({ role }) => Teams.isCapped(role))),
    ),
  ];
  return lines.length ? [`# Seats\n\n${lines.join("\n")}`] : [];
};

export const LevelSeats = { sectionOf };
