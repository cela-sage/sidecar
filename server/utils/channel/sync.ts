import { sortBy } from "es-toolkit";
import * as Events from "../../db/events.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { errorText } from "../../../lib/text.ts";
import type { ChannelPost, Refused } from "../../../shared/types/channel.ts";
import type { ChannelSummary, SidecarEvent } from "../../../shared/types/events.ts";
import type { Presence, LiveSession } from "../../../shared/types/conversation/status.ts";
import { Notices } from "../../../shared/utils/notice.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Asks } from "../asks/store.ts";
import { Projects } from "../project/index.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Latest } from "../conversation/list/latest.ts";
import { Naps } from "../conversation/sleep/naps.ts";
import { Spawns } from "../conversation/process/spawn.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { Domains, type DomainRoom } from "../project/domain.ts";
import { TaskFiles } from "../workstream/file.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { TaskHistory } from "../workstream/history.ts";
import { Teams, type CappedSeat } from "../tasks/teams.ts";
import { ChannelFold, type Folded } from "./fold.ts";
import { RoomView } from "./view.ts";
import { Members } from "./members.ts";
import { ChannelStore, type NewEntry } from "./store.ts";

export interface Synced {
  file: TaskFile;
  folded: Folded;
  sessions: LiveSession[];
}

export interface Settled {
  done: string[];
  refused: Refused[];
}

interface Seating {
  project?: string;
  room?: DomainRoom;
}

const tokenOf = (sessions: LiveSession[], key: string): string =>
  Projects.find(sessions.find((one) => one.key === key)?.seat?.project)?.token ?? "";

interface RelaysInput {
  folded: Folded;
  joining: NewEntry[];
  events: SidecarEvent[];
}

// A kill or resume in flight writes its own line, so a read meanwhile must not write one for the same keys.
const settling = new Set<string>();

const refold = (slug: string): Folded => ChannelFold.fold(ChannelStore.read(slug), Asks.settledPosts());

const lineOf = (post: ChannelPost): string => Latest.sentOf({ ...post, text: Notices.raisedText(post.text) });

// Latest is someone else's post, so a system line never makes a row unread, though the channel's New marker counts both.
const summaryOf = (folded: Folded): ChannelSummary => {
  const raised = RoomView.raisedOf(folded);
  const posts = folded.lines.filter((one): one is ChannelPost => one.kind === "post");
  const latest = posts.findLast((one) => one.by !== "YOU");
  const forUser = RoomView.forUserIn(folded);
  const last = posts.at(-1);
  const raiser = folded.posts.get(raised.at(-1) ?? "")?.by;
  return {
    raised: raised.length,
    ...(latest ? { latest: { at: latest.at, by: latest.by } } : {}),
    ...(forUser ? { forUser: { at: forUser.at, by: forUser.by } } : {}),
    ...(last ? { said: { at: last.at, by: last.by, text: lineOf(last) } } : {}),
    ...filled({ raiser }),
  };
};

const changed = (slug: string, folded: Folded = refold(slug)): void =>
  Events.publish({ topic: "channel.changed", data: { slug, ...summaryOf(folded) } });

const moverOf = (slug: string): string | undefined => {
  const last = TaskHistory.read(slug).findLast((entry) => entry.kind === "state");
  if (last?.who === "YOU") return "YOU";
  return last?.from ? TaskCaller.keyByTitle(last.from) : undefined;
};

const joinsOf = ({ file, folded, sessions }: Synced, { project, room }: Seating): NewEntry[] => {
  const since = Date.parse(folded.lines.at(-1)?.at ?? "") || 0;
  const isTeam = Workstreams.isTeam(file.task);
  const isDomain = Workstreams.isDomain(file.task);
  const fresh = Members.derive({
    sessions,
    slug: file.slug,
    project,
    isTeam,
    isDomain,
    ...filled({ room }),
  }).filter(({ session }) => !folded.joined.has(session.key));
  const spawners = fresh.length ? Spawns.spawners() : new Map<string, string>();
  const freshKeys = new Set(fresh.map((one) => one.session.key));
  const settled = sessions.filter((one) => !freshKeys.has(one.key));
  const added: Partial<Record<CappedSeat, number>> = {};
  const inOrder = sortBy(fresh, [({ session }) => session.startedAt ?? 0, ({ role }) => Members.rank(role)]);
  return inOrder.map(({ session, role }) => {
    const by = spawners.get(session.key);
    const seat = isTeam && Teams.isCapped(role) ? role : undefined;
    if (seat) added[seat] = (added[seat] ?? 0) + 1;
    const note = seat
      ? Teams.noteOf({
          team: file,
          seat,
          held: Teams.heldBy({ team: file, sessions: settled, seat }) + (added[seat] ?? 0),
        })
      : undefined;
    return {
      kind: "join" as const,
      key: session.key,
      title: session.name ?? session.key,
      role,
      ...filled({ by }),
      ...(session.presence === "offline" && !Naps.has(session.key) ? { offline: true as const } : {}),
      ...(session.startedAt && session.startedAt > since ? { at: new Date(session.startedAt).toISOString() } : {}),
      ...filled({ note }),
    };
  });
};

// Who falls asleep by itself counts as here, so neither that nor its wake writes a line among what people said.
const missing = (synced: Synced): NewEntry[] => {
  const { file, folded, sessions } = synced;
  const now = new Map(sessions.map((one) => [one.key, one.presence]));
  const keys = [...folded.joined.keys()].filter((key) => !settling.has(key));
  const moved = (from: Presence): string[] =>
    keys.filter((key) => folded.presence.get(key) === from && now.has(key) && now.get(key) !== from);
  const removed = keys.filter((key) => !now.has(key) && folded.presence.get(key) !== "removed");
  const archived = Workstreams.isArchived(file.task.state);
  const mover = archived === folded.archived ? undefined : moverOf(file.slug);
  const room = Domains.roomOf(file);
  const seating: Seating = { project: file.task.project, ...filled({ room }) };
  const leads =
    room && !Workstreams.isDomain(file.task)
      ? Members.leadsOf({ sessions, room, ...filled({ project: seating.project }) })
      : new Set<string>();
  const told = (from: Presence): string[] => moved(from).filter((key) => !leads.has(key));
  const naps = Naps.all();
  const [offline, online] = [told("online").filter((key) => !naps.has(key)), told("offline")];
  const left = archived ? [] : Members.strays({ folded, sessions, ...seating }).filter((key) => !settling.has(key));
  return [
    ...(left.length ? [{ kind: "leave" as const, keys: left }] : []),
    ...joinsOf(synced, seating),
    ...(offline.length ? [{ kind: "offline" as const, keys: offline }] : []),
    ...(online.length ? [{ kind: "online" as const, keys: online }] : []),
    ...(removed.length ? [{ kind: "removed" as const, keys: removed }] : []),
    ...(archived === folded.archived
      ? []
      : [{ kind: archived ? ("archive" as const) : ("restore" as const), ...filled({ by: mover }) }]),
  ];
};

const relaysOf = ({ folded, joining, events }: RelaysInput): NewEntry[] => {
  const inside = new Set([...folded.joined.keys(), ...joining.flatMap((one) => (one.kind === "join" ? one.key : []))]);
  return events.flatMap((one) => {
    if (one.topic !== "relay.sent") return [];
    const { from, to, text } = one.data;
    const isKnown = folded.dms.has(`${one.at}|${from}|${to}`);
    return inside.has(from) && inside.has(to) && !isKnown ? [{ kind: "dm" as const, at: one.at, from, to, text }] : [];
  });
};

const homeOf = ({ slug, task }: TaskFile): string | undefined => {
  if (!Workstreams.isTicket(task)) return slug;
  if (task.team) return task.team;
  return task.project && task.domain ? Domains.named(task.project, task.domain)?.slug : undefined;
};

const roomOf = (file: TaskFile): string => {
  const home = homeOf(file);
  if (file.task.team) return `#${home}, where naming it links it`;
  if (home) return `#${home}, its domain's channel until it has a team, where naming it links it`;
  return `its team's channel once it has a \`team\``;
};

const open = (given: string, session?: string): TaskFile => {
  const file = TaskFiles.open(given, session);
  if (!Workstreams.isTicket(file.task)) return file;
  throw new Refusal(`${file.slug} is a ticket, so it has no channel: talk about it in ${roomOf(file)}`, 2);
};

const rooms = (files: TaskFile[] = TaskFiles.all()): string[] => {
  const tickets = new Set(files.flatMap((one) => (Workstreams.isTicket(one.task) ? [one.slug] : [])));
  return ChannelStore.slugs().filter((slug) => !tickets.has(slug));
};

const sync = (given: string): Synced => {
  const file = open(given);
  const sessions = liveSessions();
  const folded = refold(file.slug);
  if (Workstreams.isRoom(file.task)) return { file, folded, sessions };
  const since = ChannelStore.offset(file.slug);
  const log = Events.read(since);
  const joining = missing({ file, folded, sessions });
  const lines = [...joining, ...relaysOf({ folded, joining, events: log.events })];
  if (log.offset !== since) ChannelStore.advance(file.slug, log.offset);
  if (!lines.length) return { file, folded, sessions };
  for (const one of lines) {
    if (one.kind === "join") Faces.draw({ key: one.key, project: tokenOf(sessions, one.key) });
    ChannelStore.append(file.slug, one);
  }
  const faces = Faces.all();
  const named = sessions.map((one) => {
    const agent = one.agent ?? faces.get(one.key);
    return agent ? { ...one, agent } : one;
  });
  const caught = refold(file.slug);
  changed(file.slug, caught);
  return { file, folded: caught, sessions: named };
};

export interface SyncSettledOptions {
  keys: string[];
  act: (key: string) => Promise<unknown>;
  record: (done: string[]) => void;
}

const settled = async ({ keys, act, record }: SyncSettledOptions): Promise<Settled> => {
  for (const key of keys) settling.add(key);
  const outcomes = await Promise.allSettled(keys.map(act));
  const done = keys.filter((_, i) => outcomes[i]?.status === "fulfilled");
  const refused = outcomes.flatMap((one, i) =>
    one.status === "rejected" ? [{ key: keys[i] ?? "", reason: errorText(one.reason) }] : [],
  );
  if (done.length) record(done);
  for (const key of keys) settling.delete(key);
  return { done, refused };
};

export const ChannelSync = { changed, homeOf, open, refold, rooms, settled, summaryOf, sync };
