import { partition, sortBy } from "es-toolkit";
import type {
  BriefAccountable,
  BriefDomain,
  BriefLead,
  BriefPerson,
  BriefVacant,
  BriefWorkstream,
} from "../../../shared/types/brief.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { Project, Role, TaskFile } from "../../../shared/types/workstream/state.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Members } from "../channel/members.ts";
import { Naps } from "../conversation/sleep/naps.ts";
import { ProjectLeads } from "../project/lead.ts";
import { Leads } from "../team/lead.ts";

const ACCOUNTABLE = new Set<Role>(["DL", "AL"]);

const isKept = ({ archived, presence }: LiveSession): boolean => !archived || presence === "online";

const personOf = (session: LiveSession, seat: string): BriefPerson => ({
  key: session.key,
  name: Seated.nameOf(session),
  seat,
  title: session.name ?? session.key,
  presence: session.presence,
  ...filled({ status: session.status }),
});

const leadOf = ({ key, lead }: Project, sessions: LiveSession[]): BriefLead | undefined => {
  if (!lead) return undefined;
  const session = ProjectLeads.lasting(key, sessions);
  return { name: lead.name, ...filled({ key: session?.key, presence: session?.presence }) };
};

export interface CardsAccountableOptions {
  project: Project;
  files: TaskFile[];
  sessions: LiveSession[];
}

const accountableOf = ({
  project,
  files,
  sessions,
}: CardsAccountableOptions): { accountable: BriefAccountable[]; vacant: BriefVacant } => {
  const places = files
    .filter(({ task }) => Workstreams.isDomain(task) || Workstreams.isTeam(task))
    .map((file) => ({ file, leads: Leads.of(file, sessions) }));
  const ledBy = new Map(places.flatMap(({ file, leads }) => leads.map(({ key }) => [key, file.title])));
  const accountable = sessions
    .filter((one) => isKept(one) && one.seat.project === project.key && ACCOUNTABLE.has(one.seat.role))
    .map((one) => ({ ...personOf(one, one.seat.role), ...filled({ leads: ledBy.get(one.key) }) }));
  const empty = places.flatMap(({ file, leads }) => (leads.length || !Leads.isLed(file) ? [] : [file]));
  const [domains, teams] = partition(empty, ({ task }) => Workstreams.isDomain(task));
  return {
    accountable: sortBy(accountable, [({ presence }) => presence === "offline", ({ seat }) => seat === "AL"]),
    vacant: { domains: domains.map(({ title }) => title), teams: teams.map(({ title }) => title) },
  };
};

export interface CardsWorkstreamOptions {
  file: TaskFile;
  sessions: LiveSession[];
  project?: string;
}

const workstreamOf = ({ file, sessions, project }: CardsWorkstreamOptions): BriefWorkstream => ({
  slug: file.slug,
  title: file.title,
  state: file.task.state,
  isPermanent: Workstreams.isPermanent(file.task),
  crew: Members.derive({ sessions, slug: file.slug, ...filled({ project }) })
    .filter(({ role, session }) => role !== "DL" && (session.presence === "online" || Naps.has(session.key)))
    .map(({ session, role }) => personOf(session, role)),
});

export interface CardsGroupedOptions {
  files: TaskFile[];
  sessions: LiveSession[];
  project?: string;
}

const groupedOf = ({
  files,
  sessions,
  project,
}: CardsGroupedOptions): { domains: BriefDomain[]; workstreams: BriefWorkstream[] } => {
  const rowOf = (file: TaskFile): BriefWorkstream => workstreamOf({ file, sessions, ...filled({ project }) });
  const [inDomain, alone] = partition(
    files.filter(({ task }) => !Workstreams.isDomain(task) && !Workstreams.isRoom(task)),
    ({ task }) => !!task.domain,
  );
  const domains = [...Map.groupBy(inDomain, ({ task }) => task.domain ?? "")];
  return {
    domains: domains.map(([name, teams]) => ({ name, teams: teams.map(rowOf) })),
    workstreams: alone.map(rowOf),
  };
};

export const BriefCards = { accountableOf, groupedOf, leadOf };
