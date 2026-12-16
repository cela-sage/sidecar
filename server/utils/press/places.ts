import { Refusal } from "../../../lib/refusal.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import type { PressPlace } from "../../../shared/utils/press/index.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Projects } from "../project/index.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { isKey } from "../conversation/list/paths.ts";
import { Roles } from "../conversation/process/role.ts";
import { Domains } from "../project/domain.ts";
import { TaskFiles } from "../workstream/file.ts";
import { Teams } from "../tasks/teams.ts";

export interface Recipient {
  key: string;
  name: string;
  channel: string;
}

type Found =
  { kind: "agent"; session: LiveSession } | { kind: "team"; file: TaskFile } | { kind: "domain"; file: TaskFile };

const teams = (): ReadonlyMap<string, string> =>
  new Map(
    TaskFiles.all().flatMap((one) =>
      Workstreams.isTeam(one.task) && one.task.domain ? [[one.slug.toLowerCase(), one.task.domain]] : [],
    ),
  );

const find = (to: string): Found | undefined => {
  const given = to.toLowerCase();
  if (isKey(given)) {
    const session = liveSessions({ key: given }).find((one) => one.key === given);
    return session ? { kind: "agent", session } : undefined;
  }
  const domain = Domains.all().find((one) => one.slug === given);
  if (domain) return { kind: "domain", file: domain };
  const team = TaskFiles.all().find((one) => one.slug === given && Workstreams.isTeam(one.task));
  return team ? { kind: "team", file: team } : undefined;
};

const placeOf = (to: string): PressPlace | undefined => {
  const found = find(to);
  if (!found) return undefined;
  if (found.kind !== "agent")
    return { kind: found.kind, project: found.file.task.project, domain: found.file.task.domain };
  const { seat } = found.session;
  return { kind: "agent", project: seat?.project, domain: Seated.domainOf(seat, teams()) };
};

const nameOf = (session: { key: string; name?: string; agent?: { name: string } }): string =>
  session.agent?.name ?? session.name ?? session.key;

const agent = (session: LiveSession): Recipient => {
  const { seat } = session;
  const channel = seat?.team ?? Domains.seatOf(seat);
  if (!channel) throw new Refusal(`${nameOf(session)} sits in no channel, so the handover has nowhere to land`, 2);
  return { key: session.key, name: nameOf(session), channel };
};

const team = (file: TaskFile): Recipient => {
  const lead = Teams.seatedIn(file, liveSessions()).find((one) => one.seat?.role === "AL");
  if (!lead) throw new Refusal(`#${file.slug} has no Accountable Lead running, so nobody would own the handover`, 2);
  return { key: lead.key, name: nameOf(lead), channel: file.slug };
};

const domain = (file: TaskFile): Recipient => {
  const project = Projects.find(file.task.project);
  const lead = project && Roles.leadOf(project, file.task.domain);
  if (!lead) throw new Refusal(`no Domain Lead of #${file.slug} is running, so nobody would own the handover`, 2);
  const named = liveSessions({ key: lead.key }).find((one) => one.key === lead.key);
  return { key: lead.key, name: named ? nameOf(named) : lead.name, channel: file.slug };
};

const recipientOf = (to: string): Recipient => {
  const found = find(to);
  if (!found) throw new Refusal(`no agent, team or domain is ${to}`, 2);
  if (found.kind === "agent") return agent(found.session);
  return found.kind === "team" ? team(found.file) : domain(found.file);
};

export const PressPlaces = { placeOf, recipientOf, teams };
