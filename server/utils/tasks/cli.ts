import z from "zod";
import type {
  DomainsListed,
  LaneAsked,
  LaneCreated,
  LaneDecided,
  LaneFiled,
  LaneHeard,
  LaneJudged,
  LanePlace,
  LaneShown,
} from "../../../lib/sidecar/lane.ts";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { AskKind, TaskFile, TaskState, Tester, WorkstreamKind } from "../../../shared/types/task.ts";
import { DomainSeats } from "../../../shared/utils/domain-seats.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Projects } from "../projects.ts";
import { Faces } from "../sessions/faces.ts";
import { liveSessions } from "../sessions/index.ts";
import { TaskCaller, type Caller } from "./caller.ts";
import { Domains, type OpenDomain } from "./domains.ts";
import { TaskFiles } from "./file.ts";
import { Allocations } from "./allocations.ts";
import { TaskLane, type Decided } from "./lane.ts";
import { TaskNotice } from "./notice.ts";
import { Spinoff } from "./spinoff.ts";
import { Teams } from "./teams.ts";
import { Tickets } from "../ticket/fields.ts";

const Asked = z.object({ session: z.string() });
const OnTask = Asked.extend({ given: z.string().min(1) });

export type Asked = z.infer<typeof Asked>;
export type OnTask = z.infer<typeof OnTask>;

export interface StateAsked extends OnTask {
  state: TaskState;
  reason?: string;
  on?: string;
  testing?: Tester[];
}

export interface EscalateAsked extends OnTask {
  kind: AskKind;
  text: string;
  options: string[];
  quote?: string;
}

export interface JudgeAsked extends OnTask {
  verdict: string;
  pick?: number;
  thread?: string;
  settle?: boolean;
}

export interface DecideAsked extends OnTask {
  answer: string;
  thread?: string;
  told?: string;
}

export interface CreateAsked extends Asked {
  title: string;
  description?: string;
  kind: WorkstreamKind;
  bug?: boolean;
}

interface BugAsked {
  title: string;
  description?: string;
  caller: Caller;
  team?: TaskFile;
}

export interface HeardAsked extends Asked {
  kind: "turn" | "message";
  text: string;
}

interface Target {
  given: string;
  caller: Caller;
}

const targetOf = ({ given, session }: OnTask): Target => ({
  given: TaskFiles.open(given, session || undefined).slug,
  caller: TaskCaller.of(session),
});

const placeOf = (file: TaskFile): LanePlace | undefined => {
  const { domain, project } = file.task;
  if (!Workstreams.isTeam(file.task) || !domain || !project) return undefined;
  const title = Domains.named(project, domain)?.title;
  return { ...(title ? { domain: title } : {}), seats: Teams.countsOf(file, liveSessions()) };
};

const show = async (asked: OnTask): Promise<LaneShown> => {
  const read = TaskLane.read(targetOf(asked));
  const place = placeOf(read.file);
  return { ...read, ...(place ? { place } : {}) };
};

const ownerOnly = (session: string): Caller => {
  const caller = TaskCaller.of(session);
  if (caller.who === "YOU") return caller;
  throw new Refusal(
    `a domain is ${SidecarConfig.user()}'s, decided at onboarding, so a Domain Lead never opens or renames one`,
    2,
  );
};

const openDomain = async ({ session, ...asked }: Asked & OpenDomain): Promise<{ slug: string }> => {
  ownerOnly(session);
  return { slug: Domains.open(asked).slug };
};

const renameDomain = async ({ session, given, title }: OnTask & { title: string }): Promise<{ slug: string }> => ({
  slug: TaskLane.rename({ given: Domains.bySlug(given).slug, caller: ownerOnly(session), title }).slug,
});

const setDomainEmoji = async ({ session, given, emoji }: OnTask & { emoji: string }): Promise<{ slug: string }> => {
  ownerOnly(session);
  return { slug: Domains.setEmoji({ slug: given, emoji }).slug };
};

const listDomains = async ({ project }: { project: string }): Promise<DomainsListed> => {
  const home = Projects.named(project);
  if (!home)
    throw new Refusal(
      `no project '${project}'. One of: ${Projects.list()
        .map((one) => one.key)
        .join(", ")}`,
      2,
    );
  const sessions = liveSessions();
  const domains = Domains.all(home.key).map((domain) => ({
    slug: domain.slug,
    title: domain.title,
    ...(domain.description ? { note: domain.description } : {}),
    teams: Domains.teamsOf(domain).map((team) => ({
      slug: team.slug,
      title: team.title,
      seats: Teams.countsOf(team, sessions),
    })),
  }));
  return { project: home.key, domains };
};

const state = async ({ state: asked, reason, on, testing, ...rest }: StateAsked): Promise<LaneFiled> => ({
  file: TaskLane.state({
    ...targetOf(rest),
    state: asked,
    ...(reason ? { reason } : {}),
    ...(on ? { on } : {}),
    ...(testing ? { testing } : {}),
  }),
});

const assign = async ({ project, ...asked }: OnTask & { project: string }): Promise<LaneFiled> => ({
  file: TaskLane.assign({ ...targetOf(asked), project }),
});

const rename = async ({ title, ...asked }: OnTask & { title: string }): Promise<LaneFiled> => ({
  file: TaskLane.rename({ ...targetOf(asked), title }),
});

const describe = async ({ description, ...asked }: OnTask & { description: string }): Promise<LaneFiled> => ({
  file: TaskLane.describe({ ...targetOf(asked), description }),
});

const kind = async ({ kind: asked, ...rest }: OnTask & { kind: WorkstreamKind }): Promise<LaneFiled> => ({
  file: TaskLane.setKind({ ...targetOf(rest), kind: asked }),
});

const allocate = async ({ key, tokens, ...rest }: OnTask & { key: string; tokens: number }): Promise<LaneFiled> => ({
  file: Allocations.set({ ...targetOf(rest), key, tokens }),
});

const escalate = async ({ kind: asked, text, options, quote, ...rest }: EscalateAsked): Promise<LaneAsked> => {
  const { file, thread, decisions } = TaskLane.escalate({
    ...targetOf(rest),
    kind: asked,
    text,
    options,
    ...(quote ? { quote } : {}),
  });
  const notice = { title: file.title, subtitle: asked === "hire" ? "A hire needs you" : "Needs you", text };
  return { file, n: String(thread.n), decisions, raised: TaskNotice.raise(notice) };
};

const settledOf = async (decided: Decided, from?: string): Promise<LaneDecided> => ({
  file: decided.file,
  text: decided.text,
  told: await TaskLane.tell(decided, from ? { from } : {}),
  ...(decided.ask.from ? { asker: decided.ask.from } : {}),
});

const judge = async ({ verdict, pick, thread, settle, ...asked }: JudgeAsked): Promise<LaneJudged> => {
  const target = targetOf(asked);
  const { file, decided } = TaskLane.judge({
    ...target,
    verdict,
    ...(pick ? { pick } : {}),
    ...(thread ? { thread } : {}),
    ...(settle ? { settle } : {}),
  });
  return { file, ...(decided ? { settled: await settledOf(decided, target.caller.key) } : {}) };
};

// An agent that was told the user's answer files their words under its own name, so the record never reads as them typing.
const toldBy = ({ who, from, key }: Caller, answer: string): string => {
  if (who === "YOU") throw new Refusal(`you are ${SidecarConfig.user()}, so decide without --told`, 2);
  if (!from) throw new Refusal("--told is for an agent's conversation, which has a title", 2);
  if (answer.trim()) throw new Refusal('give their words once, as decide --told "<their words>"', 2);
  return (key && Faces.all().get(key)?.name) || "An agent";
};

const decide = async ({ answer, thread, told, ...asked }: DecideAsked): Promise<LaneDecided> => {
  const { given, caller } = targetOf(asked);
  const more = thread ? { thread } : {};
  if (told) {
    const recordedBy = toldBy(caller, answer);
    return settledOf(TaskLane.decide({ given, caller, answer: told, recordedBy, ...more }));
  }
  return settledOf(TaskLane.decide({ given, caller, answer, ...more }));
};

const intoBacklog = (slug: string, caller: Caller): LaneCreated => {
  const title = caller.who === "DL" && caller.from ? Titles.parse(caller.from) : undefined;
  const project = Projects.byToken(title?.token);
  if (!title || !project) return { slug };
  const home = DomainSeats.homeOf(title, Domains.placesOf(project.key));
  if (!home) {
    const domains = Domains.all(project.key).map((one) => one.slug);
    return { slug, assign: domains.length ? domains : [project.key] };
  }
  TaskLane.assign({ given: slug, caller, project: project.key });
  return { slug, backlog: Domains.named(project.key, home)?.slug ?? `${project.key}-${home}` };
};

// A bug filed from inside a team is a ticket of that team at once, where any other new one is still a spinoff.
const createBug = ({ title, description, caller, team }: BugAsked): LaneCreated => {
  const filed = TaskLane.create({
    title,
    kind: "temporary",
    bug: true,
    caller,
    ...(description ? { description } : {}),
  });
  if (!team?.task.project) return intoBacklog(filed.slug, caller);
  TaskLane.assign({ given: filed.slug, caller, project: team.task.project });
  return { slug: Tickets.set({ given: filed.slug, caller, set: { team: team.slug } }).slug };
};

const create = async ({ title, description, kind: asked, bug, session }: CreateAsked): Promise<LaneCreated> => {
  const caller = TaskCaller.of(session);
  const team = asked === "temporary" ? Teams.inside(caller.from) : undefined;
  if (bug && asked === "temporary")
    return createBug({ title, caller, ...(description ? { description } : {}), ...(team ? { team } : {}) });
  if (team) {
    const line = TaskLane.descriptionOf(description ?? "");
    return Spinoff.open({
      title,
      team,
      author: TaskCaller.author(session),
      ...(line ? { description: line } : {}),
    });
  }
  const { slug } = TaskLane.create({ title, kind: asked, caller, ...(description ? { description } : {}) });
  return asked === "temporary" ? intoBacklog(slug, caller) : { slug };
};

const heard = async ({ kind: asked, text, session }: HeardAsked): Promise<LaneHeard> => ({
  slugs: TaskLane.heard({ caller: TaskCaller.of(session), kind: asked, text }).map((one) => one.slug),
});

export const LaneCli = {
  Asked,
  OnTask,
  assign,
  create,
  decide,
  describe,
  escalate,
  heard,
  allocate,
  judge,
  kind,
  listDomains,
  openDomain,
  rename,
  renameDomain,
  setDomainEmoji,
  show,
  state,
  targetOf,
};
