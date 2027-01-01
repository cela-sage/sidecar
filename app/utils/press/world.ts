import type { Agent, AskTarget, AskTargetGroup } from "@cela/design";
import type { ArtifactMeta } from "~~/shared/types/artifact";
import type { PressOutcome, PressRequest } from "~~/shared/types/press";
import type { QuestionOption } from "~~/shared/types/question";
import type { LiveSession, Seat } from "~~/shared/types/conversation/status";
import type { ArtifactTask, Role } from "~~/shared/types/workstream/state";
import { PressSays, type PressPlace, type PressSeats } from "~~/shared/utils/press/index.ts";
import { Seated } from "~~/shared/utils/seated";
import { Workstreams } from "~~/shared/utils/workstream/name";
import type { PressedAnswer } from "~/utils/question/answer";
import type { TaskMeta } from "~/utils/workstream/look";

export interface PressWorld {
  catalogue: ArtifactMeta[];
  sessions: LiveSession[];
}

export interface PressPick extends Omit<PressRequest, "conversation" | "turn" | "channel" | "card" | "name"> {
  label: string;
  asks?: string;
  description?: string;
  lines?: PressedAnswer["lines"];
  reason?: string;
  svg?: string;
  tone?: PressedAnswer["tone"];
}

type Found = { kind: "agent"; session: LiveSession } | { kind: "team" | "domain"; meta: TaskMeta };

const metasOf = ({ catalogue }: PressWorld): TaskMeta[] => Tasks.withDomains(catalogue);

const spokenOf = ({ catalogue }: PressWorld, slug: string): string => {
  const { name, domain } = Tasks.nameOf(catalogue, slug);
  return domain ? `${name} in ${domain}` : name;
};

const faceOfSession = (session: LiveSession): Agent =>
  faceOf({ ...session.agent, name: Seated.nameOf(session), role: session.seat.role });

const domainLeadOf = ({ sessions }: PressWorld, { task }: TaskMeta): LiveSession | undefined =>
  sessions.find(({ seat }) => seat.role === "DL" && seat.project === task.project && seat.domain === task.domain);

const teamLeadOf = ({ sessions }: PressWorld, { slug }: TaskMeta): LiveSession | undefined =>
  sessions.find(({ seat }) => seat.role === "AL" && seat.team === slug);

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
    return { kind: "agent", project: seat.project, domain: Seated.domainOf(seat, Seated.homesOf(metasOf(world))) };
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

const agentTarget = (session: LiveSession): AskTarget => ({
  id: session.key,
  label: Seated.nameOf(session),
  agent: faceOfSession(session),
  note: ROLE_NAME[session.seat.role],
});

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

/** Where a ticket sits once it is handed to `home`. */
const spotOf = ({ domain, team }: PressHome): Pick<ArtifactTask, "domain" | "project" | "team"> => {
  const { task } = team ?? domain ?? {};
  return filled({ domain: task?.domain, project: task?.project, team: team?.slug });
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
  ids: string[];
  name: string;
  says: string;
  face?: Agent;
}

const LEADS = new Set<Role>(["AL", "DL"]);

const handOfAgent = (world: PressWorld, session: LiveSession): PressHand => {
  const { seat } = session;
  const name = Seated.nameOf(session);
  const where = whereOf(world, seat);
  const role = ROLE_NAME[seat.role];
  const says = where ? `${role} in ${where}` : role;
  return {
    ids: [session.key],
    name,
    face: faceOfSession(session),
    says: where && LEADS.has(seat.role) ? `${name} leads ${where}` : says,
  };
};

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

const failedOf = (outcome?: PressOutcome): string | undefined =>
  outcome?.state === "failed" || outcome?.state === "returned" ? asSentence(capital(outcome.line)) : undefined;

const isAnswered = (outcome?: PressOutcome): boolean => !!outcome?.said && !failedOf(outcome);

export const PressWorlds = {
  failedOf,
  isAnswered,
  kickerOf,
  groupsOf,
  handOf,
  homeOf,
  seatsOf,
  spokenOf,
  spotOf,
  targetOf,
  ticketOf,
};

const NO: PressPick = { act: "no", label: PressSays.NO, tone: "secondary" };

// An agent writes the answer it would pick first.
const ofOptions = (options: QuestionOption[]): PressPick[] =>
  options.map(({ description, label, reason, svg }) => ({
    act: "go",
    label,
    pick: label,
    ...filled({ description, reason, svg }),
  }));

export const PressChoices = { NO, ofOptions };
