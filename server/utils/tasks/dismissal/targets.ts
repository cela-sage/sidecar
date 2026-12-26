import { Refusal } from "../../../../lib/refusal.ts";
import type { DismissAsker, DismissKind, DismissRow } from "../../../../shared/types/asks.ts";
import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { plural } from "../../../../shared/utils/text.ts";
import { Members } from "../../channel/members.ts";
import { Reach } from "../../channel/reach.ts";
import { Projects } from "../../project/index.ts";
import { Faces } from "../../conversation/list/avatar.ts";
import { liveSessions } from "../../conversation/list/index.ts";
import { Seating } from "../../team/seating.ts";
import { TaskCaller } from "../../workstream/caller.ts";
import { Domains } from "../../project/domain.ts";
import { Teams } from "../teams.ts";
import type { DismissSeat, Dismissable, DismissableOf } from "./reach.ts";

const seatOf = ({ who, key, title: from }: DismissAsker): DismissSeat => {
  const seat = key ? Seating.of(key) : undefined;
  return { who, ...filled({ key }), from, ...(seat ? { seat, project: seat.project } : {}) };
};

const nameOf = ({ key, seat, agent }: LiveSession): string => {
  if (seat?.role === "EA") return "the Chief of Staff";
  return agent?.name ?? Faces.nameOf(key);
};

const askerOf = (session: string): DismissAsker => {
  const { who, from, key } = TaskCaller.of(session);
  return { who, ...filled({ key, title: from }) };
};

const callerOf = (asker: DismissAsker, asked?: string): DismissSeat => {
  const seated = seatOf(asker);
  const project = TaskCaller.projectOf({
    caller: { who: asker.who, ...filled({ seat: seated.seat }) },
    asked,
  });
  if (!project && asker.who !== "EA" && asker.who !== "YOU" && asker.who !== "UNSEATED")
    throw new Refusal("your seat is in no project, so you dismiss nothing", 2);
  return { ...seated, project };
};

const agentOf = (given: string, project?: string): LiveSession => {
  const sessions = liveSessions();
  const faces = Faces.all();
  const members = sessions
    .filter((one) => !project || one.seat?.project === project)
    .map(({ key, agent }) => ({ key, name: agent?.name ?? faces.get(key)?.name }));
  const found = Reach.resolve(given.replace(/^@/, ""), { members, left: [], everyone: [], removed: [] });
  if (found.length > 1)
    throw new Refusal(`${given} names ${found.map((one) => one.key).join(" and ")}, so give its key`, 2);
  const session = sessions.find((one) => one.key === found[0]?.key);
  if (session) return session;
  throw new Refusal(`no conversation is named ${given}${project ? ` on ${project}` : ""}`, 2);
};

const RESOLVE: { [K in DismissKind]: (given: string, project?: string) => DismissableOf<K> } = {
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
    const seat = session.seat;
    const label = nameOf(session);
    const target: DismissSeat = {
      who: seat?.role ?? "UNSEATED",
      key: session.key,
      ...filled({ from: session.name }),
      ...(seat ? { seat, project: seat.project } : {}),
    };
    return { kind: "agent", session, label, ...filled({ project: seat?.project }), seat: target };
  },
  project: (given) => {
    const found = Projects.named(given);
    if (!found) throw new Refusal(`no project '${given}'`, 2);
    return { kind: "project", key: found.key, label: found.name, project: found.key };
  },
};

const domainLeadsOf = (file: TaskFile): LiveSession[] =>
  Members.derive({
    sessions: liveSessions(),
    slug: file.slug,
    isDomain: true,
    room: Domains.roomOf(file),
    project: file.task.project,
  }).flatMap((one) => (one.role === "DL" || one.role === "SL" ? [one.session] : []));

const countOf = (count: number): string => {
  if (!count) return "no conversations";
  return count === 1 ? "its one conversation goes" : `its ${plural(count, "conversation")} go`;
};

const placeOf = ({ seat }: LiveSession): string => {
  const team = Teams.inside(seat);
  if (team) return `#${team.slug}`;
  return Projects.find(seat?.project)?.name ?? "Sidecar";
};

// The asker goes last, so a Chief of Staff removing its own project sees every other conversation stop first.
const projectRowOf = ({ key, label }: DismissableOf<"project">, asker?: string): DismissRow => {
  const sessions = liveSessions().filter((one) => one.seat?.project === key);
  const goes = [...sessions.filter((one) => one.key !== asker), ...sessions.filter((one) => one.key === asker)].map(
    (one) => one.key,
  );
  return { key, name: label, sub: countOf(goes.length), isPlace: true, goes };
};

// Its leads go last, so a removal that stops halfway leaves the domain with someone who leads it.
const domainRowOf = ({ file, label }: DismissableOf<"domain">): DismissRow => {
  const held = Domains.teamsOf(file).filter((one) => !Workstreams.isArchived(one.task.state));
  const sessions = liveSessions();
  const goes = [...held.flatMap((team) => Teams.seatedIn(team, sessions)), ...domainLeadsOf(file)].map(
    (one) => one.key,
  );
  const teams = held.map((one) => ({ key: one.slug, name: one.title }));
  const sub = teams.length
    ? `its ${plural(teams.length, "team")} and ${plural(goes.length, "conversation")} go`
    : countOf(goes.length);
  return { key: file.slug, name: label, sub, isPlace: true, goes, teams };
};

const rowOf = (target: Dismissable, asker?: string): DismissRow => {
  if (target.kind === "project") return projectRowOf(target, asker);
  if (target.kind === "domain") return domainRowOf(target);
  if (target.kind === "agent") {
    const { session } = target;
    const role = target.seat.seat?.role;
    const sub = [role, placeOf(session)].filter(Boolean).join(" · ");
    return { key: session.key, name: target.label, sub, isPlace: false, goes: [session.key] };
  }
  const goes = Teams.seatedIn(target.file, liveSessions()).map((one) => one.key);
  return { key: target.file.slug, name: target.label, sub: countOf(goes.length), isPlace: true, goes };
};

const namesOf = (keys: string[]): string[] => {
  const sessions = liveSessions();
  return keys.map((key) => {
    const session = sessions.find((one) => one.key === key);
    return session ? nameOf(session) : Faces.nameOf(key);
  });
};

const actorOf = ({ who, key }: DismissAsker): string => {
  if (who === "EA") return "the Chief of Staff";
  if (who === "YOU" || who === "UNSEATED" || !key) return "one of your conversations";
  return Faces.nameOf(key);
};

export const DismissTargets = {
  actorOf,
  agentOf,
  askerOf,
  callerOf,
  namesOf,
  resolve: RESOLVE,
  rowOf,
  seatOf,
};
