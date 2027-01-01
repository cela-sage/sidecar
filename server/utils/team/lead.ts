import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { QaSeat } from "../../../shared/utils/qa.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Projects } from "../project/index.ts";
import { Teams } from "../tasks/teams.ts";

const ofDomain = ({ task }: TaskFile, sessions: LiveSession[]): LiveSession[] => {
  const project = Projects.find(task.project)?.key;
  const { domain } = task;
  if (!project || !domain) return [];
  return sessions.filter(
    ({ seat }) => seat.role === "DL" && Seated.isOnDomain(seat, { project, domain, teams: new Map() }),
  );
};

const ofTeam = (file: TaskFile, sessions: LiveSession[]): LiveSession[] =>
  Teams.seatedIn(file, sessions).filter(({ seat }) => seat.role === "AL");

const of = (file: TaskFile, sessions: LiveSession[]): LiveSession[] => {
  const leads = Workstreams.isDomain(file.task) ? ofDomain(file, sessions) : ofTeam(file, sessions);
  return Seated.latestFirst(leads.filter((one) => one.presence === "online" || !one.archived));
};

/** QA agents take their tickets from Sidecar itself, so a QA team runs without a lead. */
const isLed = (file: TaskFile): boolean =>
  (Workstreams.isDomain(file.task) || Workstreams.isTeam(file.task)) && !QaSeat.isTeam(file);

export const Leads = { isLed, of };
