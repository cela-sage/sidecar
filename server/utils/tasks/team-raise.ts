import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import type { TaskFile } from "../../../shared/types/task.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Channels } from "../channels/index.ts";
import { Projects } from "../projects.ts";
import { TaskCaller, type Caller } from "./caller.ts";
import { Domains } from "./domains.ts";
import { TaskFiles } from "./file.ts";
import { TaskNotice } from "./notice.ts";
import { TeamChanges, type TeamChange } from "./team-changes.ts";

export type TeamAsk =
  | { verb: "new"; name: string; domain: string }
  | { verb: "rename"; slug: string; name: string }
  | { verb: "dismiss"; slug: string }
  | { verb: "move"; slug: string; domain: string };

type Verb = TeamAsk["verb"];
type Of<V extends Verb> = Extract<TeamAsk, { verb: V }>;

interface Plan {
  change: TeamChange;
  domain: TaskFile;
  question: string;
}

export interface TeamDone {
  said: string;
}

const teamOf = (slug: string): TaskFile => {
  const file = TaskFiles.open(slug);
  if (!Workstreams.isTeam(file.task)) throw new Refusal(`${file.slug} is not a team`, 2);
  return file;
};

const domainOf = ({ slug, task }: TaskFile): TaskFile => {
  const hit = task.project && task.domain ? Domains.named(task.project, task.domain) : undefined;
  if (hit) return hit;
  throw new Refusal(`${slug} names a domain its project does not have`, 2);
};

const nameOf = (name: string): string => {
  const title = name.trim();
  if (title) return title;
  throw new Refusal('a team needs its name in quotes: sidecar team new "<name>" --domain <d>', 2);
};

const PLANS: { [V in Verb]: (ask: Of<V>, project?: string) => Plan } = {
  new: ({ name, domain: given }, project) => {
    const domain = Domains.resolve(given, project);
    const title = nameOf(name);
    return {
      change: { kind: "new", name: title, project: domain.task.project ?? "", domain: domain.task.domain ?? "" },
      domain,
      question: `make ${title} a team of ${domain.title}?`,
    };
  },
  rename: ({ slug, name }) => {
    const team = teamOf(slug);
    const title = nameOf(name);
    return {
      change: { kind: "rename", slug: team.slug, name: title },
      domain: domainOf(team),
      question: `rename the team ${team.title} to ${title}?`,
    };
  },
  dismiss: ({ slug }) => {
    const team = teamOf(slug);
    return {
      change: { kind: "dismiss", slug: team.slug },
      domain: domainOf(team),
      question: `dismiss the team ${team.title}? It stops being a team and its workstream is archived.`,
    };
  },
  move: ({ slug, domain: given }) => {
    const team = teamOf(slug);
    const domain = Domains.resolve(given, team.task.project);
    if (domain.task.project !== team.task.project)
      throw new Refusal(`${team.slug} is on ${team.task.project}, and ${domain.slug} is not one of its domains`, 2);
    if (domain.task.domain === team.task.domain) throw new Refusal(`${team.slug} is in ${domain.title} already`, 2);
    return {
      change: { kind: "move", slug: team.slug, domain: domain.task.domain ?? "" },
      domain,
      question: `move the team ${team.title} to ${domain.title}?`,
    };
  },
};

export interface TeamRaisePlannedOptions<V extends Verb> {
  verb: V;
  ask: Of<V>;
  project?: string;
}

const planned = <V extends Verb>({ verb, ask, project }: TeamRaisePlannedOptions<V>): Plan => PLANS[verb](ask, project);

const projectOf = ({ from }: Caller): string | undefined => {
  const token = from ? Titles.parse(from)?.token : undefined;
  return Projects.list().find((one) => one.token === token)?.key;
};

const raise = async ({ change, domain, question }: Plan, session: string): Promise<TeamDone> => {
  const text = `@boss Yes or no: ${question} Your ✅ lands it, and your ❌ drops it.`;
  const post = await Channels.post({ given: domain.slug, author: TaskCaller.author(session), text });
  TeamChanges.hold({ channel: domain.slug, post: post.id }, change);
  TaskNotice.raise({ title: `#${domain.slug}`, subtitle: "A team change needs you", text: Plain.of(post.text) });
  return { said: `raised in #${domain.slug} as ${post.id}, and it lands on ${SidecarConfig.user()}'s ✅` };
};

const run = async (ask: TeamAsk, session: string): Promise<TeamDone> => {
  const caller = TaskCaller.of(session);
  if (caller.who !== "YOU" && caller.who !== "DL")
    throw new Refusal(`only a Domain Lead raises a team change, and ${SidecarConfig.user()} decides it`, 2);
  const project = projectOf(caller);
  const plan = planned({ verb: ask.verb, ask, project });
  if (caller.who === "YOU") return { said: TeamChanges.land(plan.change) };
  if (plan.domain.task.project !== project)
    throw new Refusal(`${plan.domain.slug} is not a domain of your project, so its Domain Lead raises this`, 2);
  return raise(plan, session);
};

export const TeamRaise = { run };
