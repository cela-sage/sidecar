import z from "zod";
import type {
  DomainsListed,
  LaneAsked,
  LaneDecided,
  LaneFiled,
  LaneHeard,
  LaneJudged,
  LanePlace,
  LaneRaised,
  LaneShown,
} from "../../../shared/types/workstream/lane.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { RuleStore, type RuleAddress } from "../../../lib/rule/store.ts";
import type { LookColor } from "../../../shared/types/look.ts";
import type { AskKind, TaskFile, TaskState, Tester } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { oneLine } from "../../../shared/utils/text.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { TaskCaller, type Caller } from "./caller.ts";
import { DomainLooks } from "../look/domain.ts";
import { Sprout } from "../look/sprout.ts";
import { IconDrawing } from "../icon/draw.ts";
import { Domains, type OpenDomain } from "../project/domain.ts";
import { TaskFiles } from "./file.ts";
import { Allocations } from "../team/allocations.ts";
import { TaskAsks, type Decided } from "./asks.ts";
import { TaskNotes } from "./notes.ts";
import { TaskPlace } from "./place.ts";
import { TaskLane } from "./lane.ts";
import { Raises } from "../tasks/raises.ts";
import { Teams } from "../tasks/teams.ts";

const Asked = z.object({ session: z.string() });
const Words = z.string().transform(oneLine).pipe(z.string().min(1));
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
  return { ...filled({ domain: title }), seats: Teams.countsOf(file, liveSessions()) };
};

const show = async (asked: OnTask): Promise<LaneShown> => {
  const read = TaskNotes.read(targetOf(asked));
  const place = placeOf(read.file);
  return { ...read, ...filled({ place }) };
};

interface DomainChange {
  session: string;
  project?: string;
}

const ownerOnly = ({ session, project }: DomainChange): Caller => {
  const caller = TaskCaller.of(session);
  if (caller.who === "YOU") return caller;
  if (caller.who === "UNSEATED") throw TaskCaller.seatless("opening or renaming a domain");
  if (caller.who !== "PL")
    throw new Refusal(
      `a domain is ${SidecarConfig.user()}'s, changed only by the Project Lead they ask, so a Domain Lead never opens or renames one`,
      2,
    );
  const seated = TaskCaller.seatedOf(caller);
  if (seated === project) return caller;
  throw new Refusal(
    `a Project Lead changes ${seated}'s domains only, so hand this to ${project}'s Project Lead with sidecar relay --project ${project} "<text>"`,
    2,
  );
};

const homeOf = (given: string): string | undefined => Domains.bySlug(given).task.project;

const openDomain = async ({ session, ...asked }: Asked & OpenDomain): Promise<{ slug: string }> => {
  ownerOnly({ session, project: Domains.projectOf(asked.project).key });
  return { slug: Domains.open(asked).slug };
};

const renameDomain = async ({ session, given, title }: OnTask & { title: string }): Promise<{ slug: string }> => ({
  slug: TaskLane.rename({
    given: Domains.bySlug(given).slug,
    caller: ownerOnly({ session, project: homeOf(given) }),
    title,
  }).slug,
});

const setDomainEmoji = async ({ session, given, emoji }: OnTask & { emoji: string }): Promise<{ slug: string }> => {
  ownerOnly({ session, project: homeOf(given) });
  return { slug: Domains.setEmoji({ slug: given, emoji }).slug };
};

const setDomainIcon = async ({ session, given, icon }: OnTask & { icon: string }): Promise<{ slug: string }> => {
  ownerOnly({ session, project: homeOf(given) });
  return { slug: Domains.setIcon({ slug: given, icon }).slug };
};

const drawDomainIcon = async ({ session, given, told }: OnTask & { told: string }): Promise<{ slug: string }> => {
  ownerOnly({ session, project: homeOf(given) });
  const { slug, task, title } = Domains.bySlug(given);
  const icon = await IconDrawing.draw({ asked: { name: title, now: task.icon, told } });
  return { slug: Domains.setIcon({ slug, icon }).slug };
};

const colorDomain = async ({ session, given, color }: OnTask & { color: LookColor }): Promise<{ slug: string }> => {
  ownerOnly({ session, project: homeOf(given) });
  const { slug } = Domains.bySlug(given);
  DomainLooks.paint({ color, slug });
  return { slug };
};

const dressLead = async ({ session, given, told }: OnTask & { told: string }): Promise<{ slug: string }> => {
  ownerOnly({ session, project: homeOf(given) });
  const { slug } = Domains.bySlug(given);
  await Sprout.draw({ slug, told });
  return { slug };
};

const ownedBy = (address: RuleAddress): { owns?: string } => {
  const owns = RuleStore.ownsOf(address);
  return owns ? { owns } : {};
};

const listDomains = async ({ project }: { project: string }): Promise<DomainsListed> => {
  const home = Domains.projectOf(project);
  const sessions = liveSessions();
  const domains = Domains.all(home.key).map((domain) => ({
    slug: domain.slug,
    title: domain.title,
    ...filled({ note: domain.description }),
    ...(domain.task.domain ? ownedBy({ project: home.key, domain: domain.task.domain }) : {}),
    teams: Domains.teamsOf(domain).map((team) => ({
      slug: team.slug,
      title: team.title,
      ...ownedBy({ project: home.key, team: team.slug }),
      seats: Teams.countsOf(team, sessions),
    })),
  }));
  return { project: home.key, domains };
};

const state = async ({ state: asked, reason, on, testing, ...rest }: StateAsked): Promise<LaneFiled> => ({
  file: await TaskLane.state({
    ...targetOf(rest),
    state: asked,
    ...filled({ reason, on, testing }),
  }),
});

const assign = async ({ project, ...asked }: OnTask & { project: string }): Promise<LaneFiled> => ({
  file: TaskPlace.assign({ ...targetOf(asked), project }),
});

const rename = async ({ title, ...asked }: OnTask & { title: string }): Promise<LaneFiled> => ({
  file: TaskLane.rename({ ...targetOf(asked), title }),
});

const describe = async ({ description, ...asked }: OnTask & { description: string }): Promise<LaneFiled> => ({
  file: TaskLane.describe({ ...targetOf(asked), description }),
});

const allocate = async ({ key, tokens, ...rest }: OnTask & { key: string; tokens: number }): Promise<LaneFiled> => ({
  file: Allocations.set({ ...targetOf(rest), key, tokens }),
});

const raise = ({ target, ...rest }: OnTask & { target: string }): Promise<LaneRaised> =>
  Raises.raise({ ...targetOf(rest), target });

const escalate = async ({ kind: asked, text, options, quote, ...rest }: EscalateAsked): Promise<LaneAsked> => {
  const { file, thread, decisions } = TaskAsks.escalate({
    ...targetOf(rest),
    kind: asked,
    text,
    options,
    ...filled({ quote }),
  });
  return { file, n: String(thread.n), decisions };
};

// Only the user decides, from a terminal or through an agent they told, so the answer reaches the asker as theirs with no author line.
const HIS = { isHis: true } as const;

const settledOf = async (decided: Decided, sender: Parameters<typeof TaskAsks.tell>[1]): Promise<LaneDecided> => ({
  file: decided.file,
  text: decided.text,
  told: await TaskAsks.tell(decided, sender),
  ...filled({ asker: decided.ask.from }),
});

const judge = async ({ verdict, pick, thread, settle, ...asked }: JudgeAsked): Promise<LaneJudged> => {
  const target = targetOf(asked);
  const { file, decided } = TaskAsks.judge({
    ...target,
    verdict,
    ...filled({ pick, thread, settle }),
  });
  return { file, ...(decided ? { settled: await settledOf(decided, { from: target.caller.key }) } : {}) };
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
    return settledOf(TaskAsks.decide({ given, caller, answer: told, recordedBy, ...more }), HIS);
  }
  return settledOf(TaskAsks.decide({ given, caller, answer, ...more }), HIS);
};

const heard = async ({ kind: asked, text, session }: HeardAsked): Promise<LaneHeard> => ({
  slugs: TaskNotes.heard({ caller: TaskCaller.of(session), kind: asked, text }).map((one) => one.slug),
});

export const LaneCli = {
  Asked,
  OnTask,
  assign,
  decide,
  describe,
  colorDomain,
  dressLead,
  drawDomainIcon,
  escalate,
  heard,
  allocate,
  judge,
  listDomains,
  openDomain,
  raise,
  rename,
  renameDomain,
  setDomainEmoji,
  setDomainIcon,
  show,
  state,
  targetOf,
  Words,
};
