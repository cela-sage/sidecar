import type { ArtifactMeta } from "~~/shared/types/artifact";
import type { HistoryEntry } from "~~/shared/types/history";
import type { LiveSession } from "~~/shared/types/session";
import type { ArtifactTask, TaskState } from "~~/shared/types/task";
import { Seated, type NamedWork } from "../../shared/utils/seated.ts";
import { Workstreams } from "../../shared/utils/workstream.ts";
import { deslug } from "./label.ts";
import type { TaskStory } from "./timeline";

// Violet runs on its own, hollow while it waits on someone else, red waits on you, grey is archived.
export type TaskLook = "running" | "waiting" | "needs" | "archived";
export type StepKind = TaskLook | "past" | "future" | "decided";
export type StepJoint = "none" | "solid" | "primary" | "dashed";
export type AgentState = "working" | "needs input" | "idle";

export type TaskMeta = ArtifactMeta & { task: ArtifactTask };

export interface TaskStep {
  label: string;
  kind: StepKind;
  joint: StepJoint;
  tip: string;
  state?: TaskState;
}

const LOOK: Record<TaskState, TaskLook> = {
  unassigned: "waiting",
  backlog: "waiting",
  todo: "waiting",
  running: "running",
  blocked: "needs",
  waiting: "waiting",
  review: "needs",
  finished: "needs",
  archived: "archived",
};

const STEP_LABEL: Partial<Record<TaskState, string>> = { unassigned: "Inbox", running: "In progress" };

const TIP: Record<TaskState, string> = {
  unassigned: "Not on a project yet",
  backlog: "On its project's board, where it is refined",
  todo: "Refined, and it waits for its lead to be free",
  running: "An Individual Contributor runs it",
  blocked: "The Individual Contributor is blocked on you",
  waiting: "It waits on a third party",
  review: "Handed off, and it waits on its review",
  finished: "The Individual Contributor finished it, and it waits on your mark",
  archived: "Archived is your mark, and it means you checked it and closed it",
};

// Ink's agent hues, the first four in the order the design gave the default lanes.
const TINTS = ["sky", "violet", "teal", "lime", "amber", "iris", "pink"];
const PATH: TaskState[] = ["unassigned", "backlog", "todo", "running"];
const PRESSING: TaskState[] = [
  "review",
  "finished",
  "blocked",
  "running",
  "waiting",
  "todo",
  "backlog",
  "unassigned",
  "archived",
];
const AGENT_ORDER: AgentState[] = ["needs input", "working", "idle"];

const stateBeforeArchive = (entries: HistoryEntry[]): TaskState => {
  for (const entry of entries.toReversed()) {
    if ("move" in entry && entry.move && Workstreams.isArchived(entry.move.now)) return entry.move.was;
  }
  return "finished";
};

const isWorkstream = (meta: ArtifactMeta): meta is TaskMeta => !!meta.task;
const isTask = (meta: ArtifactMeta): meta is TaskMeta => isWorkstream(meta) && !Workstreams.isDomain(meta.task);
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const of = (catalogue: ArtifactMeta[]): TaskMeta[] => catalogue.filter(isTask);
const withDomains = (catalogue: ArtifactMeta[]): TaskMeta[] => catalogue.filter(isWorkstream);

const domainOf = (catalogue: ArtifactMeta[], { task }: TaskMeta): TaskMeta | undefined =>
  task.domain
    ? withDomains(catalogue).find(
        (one) => Workstreams.isDomain(one.task) && one.task.project === task.project && one.task.domain === task.domain,
      )
    : undefined;

export interface PlaceName {
  name: string;
  /** The team's domain, given only when another team of its project shares the name. */
  domain?: string;
}

// A slug is the CLI's word, so every screen names a team or a domain from here and never prints the slug.
const nameOf = (catalogue: ArtifactMeta[], slug: string): PlaceName => {
  const all = withDomains(catalogue);
  const meta = all.find((one) => one.slug === slug);
  if (!meta) return { name: deslug(slug) };
  const name = meta.title || deslug(slug);
  if (!Workstreams.isTeam(meta.task)) return { name };
  const isShared = all.some(
    (one) =>
      one.slug !== slug &&
      Workstreams.isTeam(one.task) &&
      one.task.project === meta.task.project &&
      (one.title || deslug(one.slug)) === name,
  );
  const domain = isShared ? domainOf(catalogue, meta)?.title : undefined;
  return domain ? { name, domain } : { name };
};

/** The name as plain words, with its domain after it where another team shares the name, for a line the secondary ink already draws. */
const titleOf = (catalogue: ArtifactMeta[], slug: string): string => {
  const { name, domain } = nameOf(catalogue, slug);
  return domain ? `${name} · ${domain}` : name;
};

// The same name said in one line, with the domain after it where two teams share the name.
const saidOf = (catalogue: ArtifactMeta[], slug: string): string => {
  const { name, domain } = nameOf(catalogue, slug);
  return domain ? `${name} in ${domain}` : name;
};

const tintOf = (key: string | undefined, keys: string[]): string => {
  const at = key ? keys.indexOf(key) : -1;
  return at < 0 ? "slate" : (TINTS[at % TINTS.length] ?? "slate");
};

const settledLabel = ({ settledBy, recordedBy }: TaskStory): string => {
  if (recordedBy) return `Blocked, settled by ${recordedBy}, on your word`;
  return settledBy === "YOU" ? "Blocked, settled by you" : "Blocked, settled by the Domain Lead";
};

const stepsOf = (state: TaskState, story: TaskStory = {}): TaskStep[] => {
  const { resumed, settledBy, waiting } = story;
  const at = PATH.indexOf(state);
  const reached = at < 0 ? PATH.length : at;
  const kindAt = (one: (typeof PATH)[number], i: number): TaskStep["kind"] => {
    if (i < reached) return "past";
    return i === reached ? LOOK[one] : "future";
  };
  const steps: Omit<TaskStep, "joint">[] = PATH.map((one, i) => ({
    label: STEP_LABEL[one] ?? capital(one),
    kind: kindAt(one, i),
    tip: TIP[one],
    state: one,
  }));
  if (resumed)
    steps.splice(-1, 0, {
      label: `Waited ${resumed.waited}`,
      kind: "past",
      tip: resumed.on ? `Waited on ${resumed.on}` : TIP.waiting,
    });
  if (settledBy)
    steps.push({
      label: settledLabel(story),
      kind: "decided",
      tip: "An escalation stopped it, and the decision is in the history",
    });
  if (state === "blocked") steps.push({ label: "Blocked", kind: LOOK[state], tip: TIP[state] });
  if (state === "review") steps.push({ label: "Review", kind: LOOK[state], tip: TIP[state] });
  if (state === "finished") steps.push({ label: "Finished", kind: LOOK[state], tip: TIP[state] });
  if (state === "waiting")
    steps.push({ label: waiting?.on ? `Waiting on ${waiting.on}` : "Waiting", kind: LOOK[state], tip: TIP[state] });
  steps.push({
    label: "Archived",
    kind: Workstreams.isArchived(state) ? "archived" : "future",
    tip: TIP.archived,
    state: "archived",
  });
  const jointOf = ({ kind, label }: Omit<TaskStep, "joint">, i: number): TaskStep["joint"] => {
    if (!i) return "none";
    if (kind === "future") return "dashed";
    return label === STEP_LABEL.running ? "primary" : "solid";
  };
  return steps.map((step, i) => ({ ...step, joint: jointOf(step, i) }));
};

const agentStateOf = (session: LiveSession): AgentState => {
  const lane = session.lane?.name;
  if (lane === "review" || lane === "blocked") return "needs input";
  if (lane === "working") return "working";
  if (lane === "done") return "idle";
  if (session.status === "busy") return "working";
  return session.status === "waiting" ? "needs input" : "idle";
};

const order = (a: TaskMeta, b: TaskMeta): number =>
  PRESSING.indexOf(a.task.state) - PRESSING.indexOf(b.task.state) || a.title.localeCompare(b.title);

const agentOrder = (a: LiveSession, b: LiveSession): number =>
  AGENT_ORDER.indexOf(agentStateOf(a)) - AGENT_ORDER.indexOf(agentStateOf(b)) ||
  (b.lastActive ?? 0) - (a.lastActive ?? 0);

// The seats in a team or on a ticket, as the sidecar seated them.
export interface TeamGroup {
  domain: string;
  teams: TaskMeta[];
}

export interface TeamGroupsOptions {
  project?: string;
  query?: string;
}

// Every list of teams reads alike: under its domain's title, the domains and the teams each in order of name.
const teamGroupsOf = (catalogue: ArtifactMeta[], { project, query = "" }: TeamGroupsOptions): TeamGroup[] => {
  const words = query.trim().toLowerCase();
  const groups = new Map<string, TaskMeta[]>();
  for (const one of withDomains(catalogue)) {
    if (!Workstreams.isTeam(one.task) || one.task.project !== project) continue;
    if (words && !one.slug.includes(words)) continue;
    const name = domainOf(catalogue, one)?.title ?? "No domain";
    groups.set(name, [...(groups.get(name) ?? []), one]);
  }
  return [...groups]
    .map(([domain, teams]) => ({ domain, teams: teams.toSorted((a, b) => a.slug.localeCompare(b.slug)) }))
    .toSorted((a, b) => a.domain.localeCompare(b.domain));
};

const railOf = (sessions: LiveSession[], ticket: string | NamedWork): LiveSession[] =>
  sessions
    .filter((session) => (!session.archived || session.presence === "online") && Seated.worksOn(session.seat, ticket))
    .sort(agentOrder);

export const Tasks = {
  agentOrder,
  agentStateOf,
  domainOf,
  nameOf,
  of,
  titleOf,
  order,
  railOf,
  saidOf,
  stateBeforeArchive,
  stepsOf,
  teamGroupsOf,
  tintOf,
  withDomains,
};
