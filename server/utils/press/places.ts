import { Refusal } from "../../../lib/refusal.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import type { PressPlace } from "../../../shared/utils/press/index.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Projects } from "../project/index.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { isKey } from "../conversation/list/paths.ts";
import { Domains } from "../project/domain.ts";
import { Tickets } from "../ticket/fields.ts";
import type { Caller } from "../workstream/caller.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskLane } from "../workstream/lane.ts";
import { Teams } from "../tasks/teams.ts";

export interface Recipient {
  key: string;
  name: string;
  channel: string;
}

export interface TicketHome {
  domain: TaskFile;
  team?: TaskFile;
}

export interface TicketFiling {
  given: string;
  caller: Caller;
  home: TicketHome;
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

// The handover's @ wakes an offline lead, so a lead is any seated one, and a removed conversation leaves no session.
const leadOf = (sessions: LiveSession[]): LiveSession | undefined =>
  sessions
    .filter((one) => one.presence === "online" || !one.archived)
    .toSorted(
      (a, b) =>
        Number(b.presence === "online") - Number(a.presence === "online") || (b.lastActive ?? 0) - (a.lastActive ?? 0),
    )[0];

const team = (file: TaskFile): Recipient => {
  const lead = leadOf(Teams.seatedIn(file, liveSessions({ scope: "seated" })).filter((one) => one.seat?.role === "AL"));
  if (!lead) throw new Refusal(`no Accountable Lead sits in #${file.slug}, so nobody would own the handover`, 2);
  return { key: lead.key, name: nameOf(lead), channel: file.slug };
};

const domain = (file: TaskFile): Recipient => {
  const project = Projects.find(file.task.project)?.key;
  const lead = leadOf(
    liveSessions({ scope: "seated" }).filter(
      ({ seat }) => seat?.role === "DL" && !!project && seat.project === project && seat.domain === file.task.domain,
    ),
  );
  if (!lead) throw new Refusal(`no Domain Lead sits on #${file.slug}, so nobody would own the handover`, 2);
  return { key: lead.key, name: nameOf(lead), channel: file.slug };
};

const recipientOf = (to: string): Recipient => {
  const found = find(to);
  if (!found) throw new Refusal(`no agent, team or domain is ${to}`, 2);
  if (found.kind === "agent") return agent(found.session);
  return found.kind === "team" ? team(found.file) : domain(found.file);
};

// A ticket lands in a domain's backlog, so one given to a team lands in its team's domain.
const homeOf = (to: string): TicketHome => {
  const found = find(to);
  if (!found || found.kind === "agent")
    throw new Refusal(`a ticket goes to a domain or a team, and ${to} is neither`, 2);
  if (found.kind === "domain") return { domain: found.file };
  const domain = Domains.named(found.file.task.project ?? "", found.file.task.domain ?? "");
  if (!domain) throw new Refusal(`#${found.file.slug} sits in no domain, so the ticket has no backlog to land in`, 2);
  return { domain, team: found.file };
};

// A ticket takes a team only once it sits on a project, so it lands in the domain first.
const fileIn = ({ given, caller, home }: TicketFiling): TaskFile => {
  const assigned = TaskLane.assign({ given, caller, project: home.domain.slug });
  return home.team ? Tickets.set({ given, caller, set: { team: home.team.slug } }) : assigned;
};

export const PressPlaces = { fileIn, homeOf, placeOf, recipientOf, teams };
