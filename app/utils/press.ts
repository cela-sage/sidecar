import type { AskTarget, AskTargetGroup } from "@cela/design";
import type { ArtifactMeta } from "~~/shared/types/artifact";
import type { PressOutcome } from "~~/shared/types/press";
import type { LiveSession, Seat } from "~~/shared/types/session";
import type { Role } from "~~/shared/types/task";
import type { PressPlace, PressSeats } from "~~/shared/utils/press/index.ts";
import { Seated } from "~~/shared/utils/seated";
import { Workstreams } from "~~/shared/utils/workstream";
import type { TaskMeta } from "~/utils/tasks";

export interface PressWorld {
  catalogue: ArtifactMeta[];
  sessions: LiveSession[];
}

type Found = { kind: "agent"; session: LiveSession } | { kind: "team" | "domain"; meta: TaskMeta };

const ROLE_NAME: Record<Role, string> = {
  EA: "Chief of Staff",
  DL: "Domain Lead",
  SL: "Solution Lead",
  AL: "Accountable Lead",
  IC: "Individual Contributor",
};

const metasOf = ({ catalogue }: PressWorld): TaskMeta[] => Tasks.withDomains(catalogue);

const nameOf = (session: LiveSession): string => session.agent?.name ?? session.name ?? session.key;

const faceOfSession = (session: LiveSession): AskTarget["agent"] =>
  faceOf({ name: nameOf(session), role: session.seat?.role });

const teamsOf = (world: PressWorld): ReadonlyMap<string, string> =>
  new Map(
    metasOf(world).flatMap((one) =>
      Workstreams.isTeam(one.task) && one.task.domain ? [[one.slug.toLowerCase(), one.task.domain]] : [],
    ),
  );

const domainLeadOf = ({ sessions }: PressWorld, { task }: TaskMeta): LiveSession | undefined =>
  sessions.find(({ seat }) => seat?.role === "DL" && seat.project === task.project && seat.domain === task.domain);

const teamLeadOf = ({ sessions }: PressWorld, { slug }: TaskMeta): LiveSession | undefined =>
  sessions.find(({ seat }) => seat?.role === "AL" && seat.team === slug);

const find = (world: PressWorld, to: string): Found | undefined => {
  const given = to.toLowerCase();
  const session = world.sessions.find((one) => one.key === given);
  if (session) return { kind: "agent", session };
  const meta = metasOf(world).find((one) => one.slug === given);
  if (meta && Workstreams.isDomain(meta.task)) return { kind: "domain", meta };
  return meta && Workstreams.isTeam(meta.task) ? { kind: "team", meta } : undefined;
};

const placeOf =
  (world: PressWorld) =>
  (to: string): PressPlace | undefined => {
    const found = find(world, to);
    if (!found) return undefined;
    if (found.kind !== "agent")
      return { kind: found.kind, project: found.meta.task.project, domain: found.meta.task.domain };
    const { seat } = found.session;
    return { kind: "agent", project: seat?.project, domain: Seated.domainOf(seat, teamsOf(world)) };
  };

const seatsOf = (world: PressWorld, author?: Seat): PressSeats => ({
  ...(author ? { author } : {}),
  placeOf: placeOf(world),
  teams: teamsOf(world),
});

const domainTarget = (world: PressWorld, meta: TaskMeta): AskTarget => {
  const lead = domainLeadOf(world, meta);
  return { id: meta.slug, label: meta.title, ...(lead ? { note: nameOf(lead), agent: faceOfSession(lead) } : {}) };
};

const teamTarget = (world: PressWorld, meta: TaskMeta): AskTarget => {
  const lead = teamLeadOf(world, meta);
  return { id: meta.slug, label: `#${meta.slug}`, note: lead ? nameOf(lead) : "no lead yet" };
};

const agentTarget = (session: LiveSession): AskTarget => {
  const role = session.seat?.role;
  return {
    id: session.key,
    label: nameOf(session),
    agent: faceOfSession(session),
    ...(role ? { note: ROLE_NAME[role] } : {}),
  };
};

const targetOf = (world: PressWorld, to?: string): AskTarget | undefined => {
  const found = to ? find(world, to) : undefined;
  if (!found) return undefined;
  if (found.kind === "agent") return agentTarget(found.session);
  return found.kind === "domain" ? domainTarget(world, found.meta) : teamTarget(world, found.meta);
};

const isLive = ({ task }: TaskMeta): boolean => !Workstreams.isArchived(task.state);

export interface PressGroupsOptions {
  hasAgents: boolean;
  project?: string;
}

const groupsOf = (world: PressWorld, { hasAgents, project }: PressGroupsOptions): AskTargetGroup[] => {
  const isHere = (key?: string): boolean => !project || key === project;
  const metas = metasOf(world).filter((one) => isLive(one) && isHere(one.task.project));
  const groups: AskTargetGroup[] = [
    {
      label: "Domains",
      targets: metas.filter((one) => Workstreams.isDomain(one.task)).map((one) => domainTarget(world, one)),
    },
    {
      label: "Teams",
      targets: metas.filter((one) => Workstreams.isTeam(one.task)).map((one) => teamTarget(world, one)),
    },
    {
      label: "Agents",
      targets: hasAgents
        ? world.sessions
            .filter((one) => one.seat?.role && one.presence === "online" && isHere(one.seat.project))
            .map(agentTarget)
        : [],
    },
  ];
  return groups.filter((group) => group.targets.length);
};

const ticketOf = (world: PressWorld, given: string): TaskMeta | undefined => {
  const named = given.toLowerCase();
  return metasOf(world).find((one) =>
    [one.slug, one.task.id, ...(one.task.was ?? [])].some((name) => name?.toLowerCase() === named),
  );
};

const leadNameOf = (world: PressWorld, to?: string): string | undefined => {
  const found = to ? find(world, to) : undefined;
  if (!found) return undefined;
  if (found.kind === "agent") return nameOf(found.session);
  const lead = found.kind === "domain" ? domainLeadOf(world, found.meta) : teamLeadOf(world, found.meta);
  return lead && nameOf(lead);
};

const domainSlugOf = (world: PressWorld, seat?: Seat): string | undefined =>
  metasOf(world).find(
    ({ task }) => Workstreams.isDomain(task) && task.project === seat?.project && task.domain === seat?.domain,
  )?.slug;

const channelOf = (world: PressWorld, to?: string): string | undefined => {
  const found = to ? find(world, to) : undefined;
  if (!found) return undefined;
  if (found.kind !== "agent") return found.meta.slug;
  const { seat } = found.session;
  return seat?.team ?? domainSlugOf(world, seat);
};

const runsOf = (world: PressWorld, to?: string): string | undefined => {
  const lead = leadNameOf(world, to);
  const channel = channelOf(world, to);
  return lead ? `a handover to ${lead}${channel ? ` in #${channel}` : ""}` : undefined;
};

const whereOf = (world: PressWorld, seat?: Seat): string | undefined => {
  if (seat?.team) return `#${seat.team}`;
  const slug = domainSlugOf(world, seat);
  return slug ? metasOf(world).find((one) => one.slug === slug)?.title : undefined;
};

export interface PressKicker {
  world: PressWorld;
  seat?: Seat;
  said: string;
}

const kickerOf = ({ world, seat, said }: PressKicker): string => {
  const where = seat?.role === "EA" ? undefined : whereOf(world, seat);
  return where ? `${said}, in ${where}` : said;
};

const failedOf = (outcome: PressOutcome | undefined, lead: string): string | undefined =>
  outcome?.state === "failed" ? `${lead} ${outcome.line.charAt(0).toUpperCase()}${outcome.line.slice(1)}.` : undefined;

const stateOf = (outcome?: PressOutcome): "asked" | "failed" | "sent" => {
  if (!outcome) return "asked";
  return outcome.state === "failed" ? "failed" : "sent";
};

const sentOf = (outcome?: PressOutcome): string | undefined =>
  outcome && outcome.state !== "failed" ? outcome.line : undefined;

export const PressWorlds = {
  failedOf,
  faceOfSession,
  kickerOf,
  groupsOf,
  nameOf,
  runsOf,
  seatsOf,
  sentOf,
  stateOf,
  targetOf,
  ticketOf,
};
