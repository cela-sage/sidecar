import type { LiveSession, Seat } from "../../../shared/types/conversation/status.ts";
import type { Role } from "../../../shared/types/workstream/state.ts";
import { PersonalityForm } from "../../../shared/utils/personality.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { People } from "../person/people.ts";
import { Leads } from "../team/lead.ts";
import { Seating } from "../team/seating.ts";
import { TaskFiles } from "../workstream/file.ts";

const FOLLOWING: readonly Role[] = ["AL", "IC"];

const leadOf = (seat: Seat, sessions: LiveSession[]): LiveSession | undefined => {
  const { project, role } = seat;
  if (!project || !FOLLOWING.includes(role)) return undefined;
  const domain = Seated.domainOf(seat, Seated.homesOf(TaskFiles.all()));
  return domain ? Leads.inProject({ project, domain }, sessions) : undefined;
};

/** The form of the Domain Lead above this seat, which everyone in a domain starts from. */
const aboveOf = (seat: Seat, sessions = liveSessions()): PersonalityForm | undefined => {
  const lead = leadOf(seat, sessions);
  return lead && of(lead.key, sessions);
};

/** An agent's whole form: the lines of its own, over those of its Domain Lead where it has one. */
const of = (key: string, sessions = liveSessions()): PersonalityForm | undefined => {
  const seat = Seating.of(key);
  const above = seat && aboveOf(seat, sessions);
  return PersonalityForm.Form.safeParse({ ...above, ...People.of(key)?.lines }).data;
};

const followersOf = (key: string): LiveSession[] => {
  if (Seating.of(key)?.role !== "DL") return [];
  const sessions = liveSessions();
  return sessions.filter(({ seat }) => leadOf(seat, sessions)?.key === key);
};

/** How the others of a project sound, so that a new one sounds like none of them. */
const soundsIn = (project?: string): string[] => {
  const seats = Seating.all();
  return People.all().flatMap(({ key, lines }) =>
    lines?.sounds && seats.get(key)?.project === project ? [lines.sounds] : [],
  );
};

export const Forms = { aboveOf, followersOf, of, soundsIn };
