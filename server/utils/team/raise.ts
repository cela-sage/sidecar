import { Refusal } from "../../../lib/refusal.ts";
import { RuleStore } from "../../../lib/rule/store.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import type { TeamSeat } from "../../../lib/config.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { Channels } from "../channel/post.ts";
import { Seats } from "./seats.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { Domains } from "../project/domain.ts";
import { TaskNotice } from "../workstream/notice.ts";
import { HeldChanges, type HeldChange } from "../tasks/held-changes.ts";
import { Teams } from "../tasks/teams.ts";

export type TeamAsk =
  | { verb: "new"; name: string; domain: string; scope: string }
  | { verb: "rename"; slug: string; name: string }
  | { verb: "move"; slug: string; domain: string }
  | { verb: "seats"; slug: string; seat: TeamSeat; model?: string; effort?: string; line?: number };

type Verb = TeamAsk["verb"];
type Of<V extends Verb> = Extract<TeamAsk, { verb: V }>;

interface Plan {
  change: HeldChange;
  domain: TaskFile;
  question: string;
  under?: string;
}

export interface TeamDone {
  said: string;
}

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
  new: ({ name, domain: given, scope: text }, project) => {
    const domain = Domains.resolve(given, project);
    const title = nameOf(name);
    const scope = RuleStore.demandScope({ name: title, text });
    return {
      change: { kind: "new", name: title, project: domain.task.project ?? "", domain: domain.task.domain ?? "", scope },
      domain,
      question: `make ${title} a team of ${domain.title}, with this scope?`,
      under: scope,
    };
  },
  rename: ({ slug, name }) => {
    const team = Teams.bySlug(slug);
    const title = nameOf(name);
    return {
      change: { kind: "rename", slug: team.slug, name: title },
      domain: domainOf(team),
      question: `rename the team ${team.title} to ${title}?`,
    };
  },
  seats: ({ slug, seat, model, effort, line }) => {
    const team = Teams.bySlug(slug);
    const terms = { ...(model ? { model } : {}), ...(effort ? { effort } : {}), ...(line ? { line } : {}) };
    const who = seat === "AL" ? "the Accountable Lead" : "the Individual Contributors";
    return {
      change: { kind: "seats", slug: team.slug, seat, terms },
      domain: domainOf(team),
      question: `start ${who} of the team ${team.title} ${Seats.describe(terms) || "on their role's terms again"}?`,
    };
  },
  move: ({ slug, domain: given }) => {
    const team = Teams.bySlug(slug);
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

const quoted = (text: string): string => `\n\n${text.replace(/^/gm, "> ")}`;

const raise = async ({ change, domain, question, under }: Plan, session: string): Promise<TeamDone> => {
  const text = `@boss Yes or no: ${question} Your ✅ lands it, and your ❌ drops it.${under ? quoted(under) : ""}`;
  const post = await Channels.post({ given: domain.slug, author: TaskCaller.author(session), text });
  HeldChanges.hold({ channel: domain.slug, post: post.id }, change);
  TaskNotice.raise({ title: `#${domain.slug}`, subtitle: "A team change needs you", text: Plain.of(post.text) });
  return { said: `raised in #${domain.slug} as ${post.id}, and it lands on ${SidecarConfig.user()}'s ✅` };
};

export interface TeamRaiseOptions {
  ask: TeamAsk;
  session: string;
  project?: string;
}

const run = async ({ ask, session, project: asked }: TeamRaiseOptions): Promise<TeamDone> => {
  const caller = TaskCaller.of(session);
  if (caller.who === "UNSEATED") throw TaskCaller.seatless("changing a team");
  if (caller.who !== "YOU" && caller.who !== "DL" && caller.who !== "EA")
    throw new Refusal(
      `only a Domain Lead or a Chief of Staff raises a team change, and ${SidecarConfig.user()} decides it`,
      2,
    );
  const project = TaskCaller.projectOf({ caller, asked }) ?? TaskCaller.seatedOf(caller);
  const plan = planned({ verb: ask.verb, ask, project });
  if (caller.who === "YOU") return { said: HeldChanges.land(plan.change) };
  const theirs = plan.domain.task.project;
  if (theirs !== project)
    throw new Refusal(
      caller.who === "EA"
        ? `${plan.domain.slug} is on ${theirs}, so ${theirs}'s Chief of Staff raises it from its door`
        : `${plan.domain.slug} is not a domain of your project, so its Domain Lead raises this`,
      2,
    );
  return raise(plan, session);
};

export const TeamRaise = { run };
