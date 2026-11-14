import { Refusal } from "../../../../lib/sidecar/refusal.ts";
import type { DismissAsker, DismissKind, DismissRow } from "../../../../shared/types/asks.ts";
import type { LiveSession } from "../../../../shared/types/session.ts";
import type { TaskFile } from "../../../../shared/types/task.ts";
import { Titles } from "../../../../shared/utils/titles.ts";
import { Workstreams } from "../../../../shared/utils/workstream.ts";
import { Members } from "../../channels/members.ts";
import { Reach } from "../../channels/reach.ts";
import { Projects } from "../../projects.ts";
import { Faces } from "../../sessions/faces.ts";
import { liveSessions } from "../../sessions/index.ts";
import { TaskCaller } from "../caller.ts";
import { Domains } from "../domains.ts";
import { Teams } from "../teams.ts";
import type { DismissSeat, Dismissable } from "./reach.ts";

const seatOf = ({ who, key, title: from }: DismissAsker): DismissSeat => {
  const title = from ? Titles.parse(from) : undefined;
  return { who, ...(key ? { key } : {}), from, title, project: Projects.byToken(title?.token)?.key };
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

const askerOf = (session: string): DismissAsker => {
  const { who, from, key } = TaskCaller.of(session);
  return { who, ...(key ? { key } : {}), ...(from ? { title: from } : {}) };
};

const callerOf = (asker: DismissAsker, asked?: string): DismissSeat => {
  const seat = seatOf(asker);
  const named = asked ? projectNamed(asked) : undefined;
  if (asker.who === "EA" && !named) throw new Refusal("the Assistant names the project it acts in: --project <key>", 2);
  if (asker.who === "EA" || asker.who === "YOU") return { ...seat, project: named };
  if (!seat.project) throw new Refusal("your title names no project, so you dismiss nothing", 2);
  if (named && named !== seat.project)
    throw new Refusal(`you act inside ${seat.project} only, so --project ${asked} is refused`, 2);
  return seat;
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

const RESOLVE: Record<DismissKind, (given: string, project?: string) => Dismissable> = {
  team: (given) => {
    const file = Teams.bySlug(given);
    return { kind: "team", file, label: file.title, project: file.task.project };
  },
  domain: (given, project) => {
    const file = Domains.resolve(given, project);
    if (Workstreams.isArchived(file.task.state)) throw new Refusal(`${file.title} is dismissed already`, 2);
    return { kind: "domain", file, label: file.title, project: file.task.project };
  },
  agent: (given, project) => {
    const session = agentOf(given, project);
    const seat = seatOf({ who: "YOU", title: session.name });
    const label = nameOf(session);
    return { kind: "agent", session, label, project: seat.project, seat: { ...seat, who: seat.title?.role ?? "YOU" } };
  },
};

const domainLeadsOf = (file: TaskFile): LiveSession[] =>
  Members.derive({
    sessions: liveSessions(),
    slug: file.slug,
    isDomain: true,
    room: Domains.roomOf(file),
    token: Projects.find(file.task.project)?.token,
  }).flatMap((one) => (one.role === "DL" || one.role === "SL" ? [one.session] : []));

const countOf = (count: number, noun: string): string => {
  if (!count) return `no ${noun}s`;
  return count === 1 ? `its one ${noun} goes` : `its ${count} ${noun}s go`;
};

const placeOf = (session: LiveSession): string => {
  const title = session.name ? Titles.parse(session.name) : undefined;
  const team = Teams.inside(session.name);
  if (team) return `#${team.slug}`;
  return Projects.byToken(title?.token)?.name ?? "the sidecar";
};

const rowOf = (target: Dismissable): DismissRow => {
  if (target.kind === "agent") {
    const { session } = target;
    const role = target.seat.title?.role;
    const sub = [role, placeOf(session)].filter(Boolean).join(" · ");
    return { key: session.key, name: target.label, sub, isPlace: false, goes: [session.key] };
  }
  const isTeam = target.kind === "team";
  if (!isTeam) Domains.demandEmpty(target.file);
  const goes = (isTeam ? Teams.seatedIn(target.file, liveSessions()) : domainLeadsOf(target.file)).map(
    (one) => one.key,
  );
  const sub = countOf(goes.length, isTeam ? "conversation" : "lead");
  return { key: target.file.slug, name: target.label, sub, isPlace: true, goes };
};

const namesOf = (keys: string[]): string[] => {
  const sessions = liveSessions();
  return keys.map((key) => {
    const session = sessions.find((one) => one.key === key);
    return session ? nameOf(session) : Faces.nameOf(key);
  });
};

const actorOf = ({ who, key }: DismissAsker): string => {
  if (who === "EA") return "the Assistant";
  if (who === "YOU" || !key) return "one of your conversations";
  return Faces.nameOf(key);
};

export const DismissTargets = { actorOf, askerOf, callerOf, namesOf, placeOf, resolve: RESOLVE, rowOf, seatOf };
