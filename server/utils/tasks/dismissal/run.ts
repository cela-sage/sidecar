import { isError } from "h3";
import { Refusal } from "../../../../lib/sidecar/refusal.ts";
import type { LiveSession } from "../../../../shared/types/session.ts";
import type { TaskFile } from "../../../../shared/types/task.ts";
import { OwnerAsks } from "../../../../shared/utils/owner-asks.ts";
import { Titles } from "../../../../shared/utils/titles.ts";
import { Members } from "../../channels/members.ts";
import { Reach } from "../../channels/reach.ts";
import { Owner } from "../../owner.ts";
import { Projects } from "../../projects.ts";
import { Faces } from "../../sessions/faces.ts";
import { liveSessions } from "../../sessions/index.ts";
import { removeSession } from "../../sessions/removal.ts";
import { TaskCaller, type Caller } from "../caller.ts";
import { Domains } from "../domains.ts";
import { TaskLane } from "../lane.ts";
import { Teams } from "../teams.ts";
import { DismissReach, type DismissSeat, type DismissTarget, type Dismissable, type DismissableOf } from "./reach.ts";

interface DismissAsk {
  target: DismissTarget;
  given: string;
  project?: string;
}

export interface Dismissed {
  said: string;
}

interface Plan {
  goes: LiveSession[];
  ask: (actor: string) => string;
  land: () => void;
  said: (removed: string[]) => string;
}

const OWNER: Caller = { who: "YOU" };
const LIST = new Intl.ListFormat("en-GB", { type: "conjunction" });

const seatOf = (from?: string): Omit<DismissSeat, "who" | "key"> => {
  const title = from ? Titles.parse(from) : undefined;
  return { from, title, project: Projects.byToken(title?.token)?.key };
};

const nameOf = ({ key, name, agent }: LiveSession): string => {
  if (name && Titles.parse(name)?.role === "EA") return "the Assistant";
  return agent?.name ?? Faces.nameOf(key);
};

const projectNamed = (given: string): string => {
  const hit = Projects.named(given);
  if (hit) return hit.key;
  const known = Projects.list()
    .map((one) => one.key)
    .join(", ");
  throw new Refusal(`no project '${given}'. One of: ${known}`, 2);
};

const callerOf = (session: string, asked?: string): DismissSeat => {
  const { who, from, key } = TaskCaller.of(session);
  const seat = seatOf(from);
  const named = asked ? projectNamed(asked) : undefined;
  if (who === "EA" && !named) throw new Refusal("the Assistant names the project it acts in: --project <key>", 2);
  if (who === "EA" || who === "YOU") return { ...seat, who, key, project: named };
  if (!seat.project) throw new Refusal("your title names no project, so you dismiss nothing", 2);
  if (named && named !== seat.project)
    throw new Refusal(`you act inside ${seat.project} only, so --project ${asked} is refused`, 2);
  return { ...seat, who, key };
};

const agentOf = (given: string, project?: string): LiveSession => {
  const sessions = liveSessions();
  const token = Projects.find(project)?.token;
  const faces = Faces.all();
  const members = sessions
    .filter((one) => !token || (!!one.name && Titles.parse(one.name)?.token === token))
    .map(({ key, agent }) => ({ key, name: agent?.name ?? faces.get(key)?.name }));
  const found = Reach.resolve(given.replace(/^@/, ""), { members, left: [], everyone: [], removed: [] });
  if (found.length > 1)
    throw new Refusal(`${given} names ${found.map((one) => one.key).join(" and ")}, so give its key`, 2);
  const session = sessions.find((one) => one.key === found[0]?.key);
  if (session) return session;
  throw new Refusal(`no conversation is named ${given}${project ? ` on ${project}` : ""}`, 2);
};

const TARGETS: Record<DismissTarget, (given: string, project?: string) => Dismissable> = {
  team: (given) => {
    const file = Teams.bySlug(given);
    return { kind: "team", file, label: file.title, project: file.task.project };
  },
  domain: (given, project) => {
    const file = Domains.resolve(given, project);
    return { kind: "domain", file, label: file.title, project: file.task.project };
  },
  agent: (given, project) => {
    const session = agentOf(given, project);
    const seat = seatOf(session.name);
    const label = nameOf(session);
    return { kind: "agent", session, label, project: seat.project, seat: { ...seat, who: seat.title?.role ?? "YOU" } };
  },
};

const archived = (label: string, removed: string[]): string => {
  const done = `${label} is dismissed and archived`;
  if (!removed.length) return done;
  return `${done}, and ${LIST.format(removed)} ${removed.length === 1 ? "is" : "are"} removed`;
};

const domainLeadsOf = (file: TaskFile): LiveSession[] =>
  Members.derive({
    sessions: liveSessions(),
    slug: file.slug,
    isDomain: true,
    room: Domains.roomOf(file),
    token: Projects.find(file.task.project)?.token,
  }).flatMap((one) => (one.role === "DL" || one.role === "SL" ? [one.session] : []));

const PLANS: { [K in DismissTarget]: (target: DismissableOf<K>) => Plan } = {
  team: ({ file, label }) => {
    const goes = Teams.seatedIn(file, liveSessions());
    return {
      goes,
      ask: (actor) => OwnerAsks.teamDismissed({ actor, title: label, count: goes.length }),
      land: () => {
        TaskLane.setKind({ given: file.slug, caller: OWNER, kind: "temporary" });
        TaskLane.state({ given: file.slug, caller: OWNER, state: "archived" });
      },
      said: (removed) => archived(label, removed),
    };
  },
  domain: ({ file, label }) => {
    Domains.demandEmpty(file);
    const goes = domainLeadsOf(file);
    return {
      goes,
      ask: (actor) => OwnerAsks.domainDismissed({ actor, title: label, count: goes.length }),
      land: () => {
        TaskLane.dismissDomain({ given: file.slug, caller: OWNER });
      },
      said: (removed) => archived(label, removed),
    };
  },
  agent: ({ session, seat, label }) => ({
    goes: [session],
    ask: (actor) =>
      OwnerAsks.agentRemoved({
        actor,
        name: label,
        place: Teams.inside(seat.from)?.title ?? Projects.find(seat.project)?.name ?? "the sidecar",
      }),
    land: () => undefined,
    said: () => `${label} is removed`,
  }),
};

const planned = <K extends DismissTarget>(target: DismissableOf<K>): Plan => PLANS[target.kind](target);

const actorOf = ({ who, key }: DismissSeat): string => {
  if (who === "EA") return "the Assistant";
  if (who === "YOU" || !key) return "one of your conversations";
  return Faces.nameOf(key);
};

const scanned = async (reason: string, kept: string): Promise<void> => {
  await Owner.confirm(reason).catch((error: unknown) => {
    if (!isError(error)) throw error;
    throw new Refusal(`${kept}, ${error.statusMessage}`, 2);
  });
};

const removedAll = async (goes: LiveSession[], kept: string): Promise<string[]> => {
  const removed: string[] = [];
  for (const one of goes) {
    const name = nameOf(one);
    const outcome = await removeSession(one.key);
    const after = removed.length ? `, after removing ${LIST.format(removed)}` : "";
    if (outcome.refused) throw new Refusal(`${name} did not stop: ${outcome.refused}${after}, so ${kept}`, 2);
    removed.push(name);
  }
  return removed;
};

// A conversation with no role reads as the user, so only a call with no session skips the fingerprint.
const run = async ({ target: kind, given, project }: DismissAsk, session: string): Promise<Dismissed> => {
  const caller = callerOf(session, project);
  const target = TARGETS[kind](given, caller.project);
  const refusal = DismissReach.of(caller, target);
  if (refusal) throw new Refusal(refusal, 2);
  const plan = planned(target);
  if (caller.key && plan.goes.some((one) => one.key === caller.key))
    throw new Refusal("this would remove you, so someone else runs it", 2);
  const kept = `${target.label} stays`;
  if (session) await scanned(plan.ask(actorOf(caller)), kept);
  const removed = await removedAll(plan.goes, kept);
  plan.land();
  return { said: plan.said(removed) };
};

export const Dismissal = { run };
