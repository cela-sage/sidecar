import type { Agent, AskTarget, AskTargetGroup } from "@cela/design";
import type { ArtifactMeta } from "~~/shared/types/artifact";
import type { PressOutcome } from "~~/shared/types/press";
import type { LiveSession, Seat } from "~~/shared/types/conversation/status";
import type { Role } from "~~/shared/types/workstream/state";
import type { PressPlace, PressSeats } from "~~/shared/utils/press/index.ts";
import { Seated } from "~~/shared/utils/seated";
import { Workstreams } from "~~/shared/utils/workstream/name";
import type { TaskMeta } from "~/utils/workstream/look";

export interface PressWorld {
  catalogue: ArtifactMeta[];
  sessions: LiveSession[];
}

type Found = { kind: "agent"; session: LiveSession } | { kind: "team" | "domain"; meta: TaskMeta };

const metasOf = ({ catalogue }: PressWorld): TaskMeta[] => Tasks.withDomains(catalogue);

// A team or a domain as a sentence says it, with the domain after a team whose name another team of the project shares.
const spokenOf = ({ catalogue }: PressWorld, slug: string): string => {
  const { name, domain } = Tasks.nameOf(catalogue, slug);
  return domain ? `${name} in ${domain}` : name;
};

const faceOfSession = (session: LiveSession): Agent =>
  faceOf({ ...session.agent, name: Seated.nameOf(session), role: session.seat?.role });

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
    return { kind: "agent", project: seat?.project, domain: Seated.domainOf(seat, Seated.homesOf(metasOf(world))) };
  };

const seatsOf = (world: PressWorld, author?: Seat): PressSeats => ({
  ...filled({ author }),
  placeOf: placeOf(world),
  teams: Seated.homesOf(metasOf(world)),
});

const domainTarget = (world: PressWorld, meta: TaskMeta): AskTarget => {
  const lead = domainLeadOf(world, meta);
  return {
    id: meta.slug,
    label: meta.title,
    ...(lead ? { note: Seated.nameOf(lead), agent: faceOfSession(lead) } : {}),
  };
};

const teamTarget = (world: PressWorld, meta: TaskMeta): AskTarget => {
  const lead = teamLeadOf(world, meta);
  return { id: meta.slug, label: spokenOf(world, meta.slug), note: lead ? Seated.nameOf(lead) : "no lead yet" };
};

const agentTarget = (session: LiveSession): AskTarget => {
  const role = session.seat?.role;
  return {
    id: session.key,
    label: Seated.nameOf(session),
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

export interface PressGroupsOptions {
  hasAgents: boolean;
  project?: string;
}

const groupsOf = (world: PressWorld, { hasAgents, project }: PressGroupsOptions): AskTargetGroup[] => {
  const isHere = (key?: string): boolean => !project || key === project;
  const metas = metasOf(world).filter((one) => Workstreams.isLive(one) && isHere(one.task.project));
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
            .filter(
              (one) =>
                one.seat?.role &&
                one.seat.role !== "PL" &&
                !Seated.isCalled(one.seat) &&
                one.presence === "online" &&
                isHere(one.seat.project),
            )
            .map(agentTarget)
        : [],
    },
  ];
  return groups.filter((group) => group.targets.length);
};

export interface PressHome {
  domain?: TaskMeta;
  team?: TaskMeta;
}

const homeOf = (world: PressWorld, to?: string): PressHome => {
  const found = to ? find(world, to) : undefined;
  if (found?.kind === "domain") return { domain: found.meta };
  if (found?.kind !== "team") return {};
  const domain = Tasks.domainOf(world.catalogue, found.meta);
  return { team: found.meta, ...filled({ domain }) };
};

const ticketOf = (world: PressWorld, given: string): TaskMeta | undefined => {
  const named = given.toLowerCase();
  return metasOf(world).find((one) =>
    [one.slug, one.task.id, ...(one.task.was ?? [])].some((name) => name?.toLowerCase() === named),
  );
};

const domainSlugOf = (world: PressWorld, seat?: Seat): string | undefined =>
  metasOf(world).find(
    ({ task }) => Workstreams.isDomain(task) && task.project === seat?.project && task.domain === seat?.domain,
  )?.slug;

const whereOf = (world: PressWorld, seat?: Seat): string | undefined => {
  const slug = seat?.team ?? domainSlugOf(world, seat);
  return slug ? spokenOf(world, slug) : undefined;
};

export interface PressHand {
  /** Every place that comes down to them, such as a domain and who leads it. */
  ids: string[];
  name: string;
  says: string;
  face?: Agent;
}

const LEADS = new Set<Role | undefined>(["AL", "DL"]);

const handOfAgent = (world: PressWorld, session: LiveSession): PressHand => {
  const { seat } = session;
  const name = Seated.nameOf(session);
  const where = whereOf(world, seat);
  const role = seat?.role ? ROLE_NAME[seat.role] : "An agent";
  const says = where ? `${role} in ${where}` : role;
  return {
    ids: [session.key],
    name,
    face: faceOfSession(session),
    says: where && LEADS.has(seat?.role) ? `${name} leads ${where}` : says,
  };
};

// Who gets what is handed over, by the name the user knows them by, or the place itself while nobody leads it.
const handOf = (world: PressWorld, to?: string): PressHand | undefined => {
  const found = to ? find(world, to) : undefined;
  if (!found) return undefined;
  if (found.kind === "agent") return handOfAgent(world, found.session);
  const lead = found.kind === "domain" ? domainLeadOf(world, found.meta) : teamLeadOf(world, found.meta);
  const { slug } = found.meta;
  if (!lead) return { ids: [slug], name: spokenOf(world, slug), says: "Nobody leads it yet" };
  return { ...handOfAgent(world, lead), ids: [slug, lead.key] };
};

export interface PressKicker {
  world: PressWorld;
  seat?: Seat;
  said: string;
}

const kickerOf = ({ world, seat, said }: PressKicker): string => {
  const where = seat?.role === "PL" ? undefined : whereOf(world, seat);
  return where ? `${said}, in ${where}` : said;
};

// A returned card says its line quietly like a sent one, where a failure reads as a sentence above its press.
const failedOf = (outcome: PressOutcome | undefined, lead?: string): string | undefined => {
  if (outcome?.state === "returned") return outcome.line;
  return outcome?.state === "failed" ? asSentence([lead, capital(outcome.line)].filter(Boolean).join(" ")) : undefined;
};

const sentOf = (outcome?: PressOutcome): string | undefined =>
  outcome?.state === "done" || outcome?.state === "declined" ? outcome.line : undefined;

export const PressWorlds = {
  failedOf,
  faceOfSession,
  kickerOf,
  groupsOf,
  handOf,
  homeOf,
  seatsOf,
  sentOf,
  spokenOf,
  targetOf,
  ticketOf,
  whereOf,
};
