import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { Channel, ChannelPost } from "../../../shared/types/channel.ts";
import type { LiveSession } from "../../../shared/types/session.ts";
import type { TaskFile } from "../../../shared/types/task.ts";
import type {
  BoardItem,
  BoardsRead,
  DomainBoard,
  DomainList,
  DomainTeam,
  TeamBoard,
  TeamTask,
} from "../../../shared/types/turn.ts";
import { DomainSeats } from "../../../shared/utils/domain-seats.ts";
import { Titles, type Ticketed } from "../../../shared/utils/titles.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import * as Events from "../../db/events.ts";
import { Channels } from "../channels/index.ts";
import { Projects } from "../projects.ts";
import { TaskCaller } from "../tasks/caller.ts";
import { Domains } from "../tasks/domains.ts";
import { TaskFiles } from "../tasks/file.ts";
import { Board, type Claimed } from "./board.ts";
import { liveSessions } from "./index.ts";
import { keyOf } from "./paths.ts";
import { liveEntries } from "./registry.ts";
import { Worked } from "./worked.ts";

export interface Claim {
  given: string;
  session: string;
  id?: string;
}

const DENIED: Record<Extract<Claimed, { deny: string }>["deny"], string> = {
  gone: "that task is not on the board any more",
  busy: "the Accountable Lead is changing that task right now, so claim it again",
  taken: "that task already has an owner",
  none: "nothing is free on the board, so ask your Accountable Lead",
};

const titleOf = ({ name }: Pick<LiveSession, "name">): ReturnType<typeof Titles.parse> =>
  name ? Titles.parse(name) : undefined;

const crewOf = (ticket: string | Ticketed, sessions: LiveSession[]): LiveSession[] =>
  sessions.filter((one) => {
    const title = titleOf(one);
    return !!title && Titles.belongsTo(title, ticket);
  });

const byLive = (a: LiveSession, b: LiveSession): number =>
  Number(b.presence === "online") - Number(a.presence === "online") || (b.lastActive ?? 0) - (a.lastActive ?? 0);

const leadOf = (crew: LiveSession[]): LiveSession | undefined =>
  crew.filter((one) => titleOf(one)?.role === "AL").toSorted(byLive)[0];

// The AL writes an owner by name in its native list and a claim writes the key, so both read as the key.
const ownerOf = (owner: string, crew: LiveSession[]): string => {
  const low = owner.toLowerCase();
  return crew.find((one) => one.key === low || one.agent?.name.toLowerCase() === low)?.key ?? owner;
};

// Only an agent's last post counts, because a later post takes its finished mark away.
const finishedBy = (channel: Channel): Set<string> => {
  const last = new Map<string, ChannelPost>();
  for (const post of [...channel.lines, ...Object.values(channel.threads).flat()]) {
    if (post.kind !== "post") continue;
    const was = last.get(post.by);
    if (!was || post.at >= was.at) last.set(post.by, post);
  }
  return new Set([...last].flatMap(([by, post]) => (post.finished ? [by] : [])));
};

const isOwnedOpen = ({ owner, status }: BoardItem): boolean => !!owner && status === "in_progress";

export interface TeamTasksOptions {
  slug: string;
  items: BoardItem[];
  crew: LiveSession[];
}

const tasksOf = ({ slug, items, crew }: TeamTasksOptions): TeamTask[] => {
  const owned = items.map((item) => (item.owner ? { ...item, owner: ownerOf(item.owner, crew) } : item));
  if (!owned.some(isOwnedOpen)) return owned;
  const finished = finishedBy(Channels.read(slug));
  return owned.map((item) =>
    isOwnedOpen(item) && finished.has(item.owner ?? "") ? { ...item, isVerifying: true } : item,
  );
};

const listOf = (sessionId: string): BoardItem[] => {
  const live = Board.of(sessionId);
  return live.length ? live : Board.keptOf(sessionId);
};

export interface TeamBoardOptions {
  slug: string;
  sessions: LiveSession[];
  runBy?: string;
}

const boardOf = ({ slug, sessions, runBy }: TeamBoardOptions): TeamBoard => {
  const crew = crewOf(slug, sessions);
  const lead = leadOf(crew);
  const sessionId = lead && Worked.sessionIdOf(lead.key);
  if (!lead || !sessionId) return { slug, tasks: [], ...(runBy ? { runBy } : {}) };
  return { slug, lead: lead.key, tasks: tasksOf({ slug, items: listOf(sessionId), crew }) };
};

const isOpenTeam = ({ task }: TaskFile): boolean => Workstreams.isTeam(task) && !Workstreams.isArchived(task.state);

const isDomainOf = (file: TaskFile, { task }: TaskFile): boolean =>
  Workstreams.isDomain(file.task) && file.task.project === task.project && file.task.domain === task.domain;

const runByOf = (team: TaskFile, files: TaskFile[]): string | undefined =>
  files.find((one) => isDomainOf(one, team))?.slug;

export interface DomainListsOptions {
  domain: TaskFile;
  files: TaskFile[];
  sessions: LiveSession[];
}

// An archived conversation can leave an unfinished list on disk for ever, so only a conversation still in the tree counts.
const listsOf = ({ domain, files, sessions }: DomainListsOptions): DomainList[] => {
  const { project = "", domain: word = "" } = domain.task;
  const token = (Projects.named(project)?.token ?? project).toLowerCase();
  const places = Domains.placesOf(project, files);
  return sessions
    .filter((one) => {
      const title = titleOf(one);
      return (
        (!one.archived || one.presence === "online") &&
        title?.role === "DL" &&
        title.token.toLowerCase() === token &&
        DomainSeats.isSeatedOn({ title, word: word.toLowerCase(), places })
      );
    })
    .toSorted(byLive)
    .flatMap((one): DomainList[] => {
      const sessionId = Worked.sessionIdOf(one.key);
      const tasks = sessionId ? listOf(sessionId) : [];
      return tasks.length ? [{ lead: one.key, tasks }] : [];
    });
};

export interface DomainTeamLinesOptions {
  domain: TaskFile;
  files: TaskFile[];
  boards: Record<string, TeamBoard>;
}

const teamLinesOf = ({ domain, files, boards }: DomainTeamLinesOptions): DomainTeam[] =>
  files
    .filter((one) => isOpenTeam(one) && isDomainOf(domain, one))
    .map(({ slug, title }) => {
      const tasks = boards[slug]?.tasks ?? [];
      return {
        slug,
        title,
        verified: tasks.filter(({ status }) => status === "completed").length,
        total: tasks.length,
        hasLead: !!boards[slug]?.lead,
      };
    });

const all = (): BoardsRead => {
  const sessions = liveSessions();
  const files = TaskFiles.all();
  const teams = Object.fromEntries(
    files
      .filter(isOpenTeam)
      .map((one) => [one.slug, boardOf({ slug: one.slug, sessions, runBy: runByOf(one, files) })]),
  );
  const domains = Object.fromEntries(
    files
      .filter(({ task }) => Workstreams.isDomain(task))
      .map((one): [string, DomainBoard] => [
        one.slug,
        {
          slug: one.slug,
          lists: listsOf({ domain: one, files, sessions }),
          teams: teamLinesOf({ domain: one, files, boards: teams }),
        },
      ]),
  );
  return { teams, domains };
};

const of = (slug: string): TeamBoard => {
  const files = TaskFiles.all();
  const file = files.find((one) => one.slug === slug);
  return boardOf({
    slug,
    sessions: liveSessions(),
    runBy: file && isOpenTeam(file) ? runByOf(file, files) : undefined,
  });
};

const domainOf = (slug: string): DomainBoard => all().domains[slug] ?? { slug, lists: [], teams: [] };

const claim = async ({ given, session, id }: Claim): Promise<{ slug: string; item: BoardItem }> => {
  const file = TaskFiles.open(given, session || undefined);
  const { key } = TaskCaller.of(session);
  const crew = crewOf(file, liveSessions());
  if (!key || !crew.some((one) => one.key === key))
    throw new Refusal(`you are not on ${file.slug}'s team, so its board is not yours to claim from`, 2);
  const lead = leadOf(crew);
  const sessionId = lead && Worked.sessionIdOf(lead.key);
  if (!sessionId) throw new Refusal(`${file.slug} has no Accountable Lead yet, so it has no board`, 2);
  const claimed = await Board.claim({ sessionId, owner: key, ...(id ? { id } : {}) });
  if ("deny" in claimed) throw new Refusal(DENIED[claimed.deny], 2);
  return { slug: file.slug, item: claimed.item };
};

let seen = new Map<string, string>();

// A lead ticks with its native TaskUpdate, which never reaches the server, and the list is gone seconds after the last tick.
const sweep = (): void => {
  const next = new Map<string, string>();
  for (const { id, name } of liveEntries()) {
    const title = name ? Titles.parse(name) : undefined;
    const slug = title?.role === "AL" ? Titles.wordAfterRole(title) : undefined;
    if (!slug && title?.role !== "DL") continue;
    const key = keyOf(id);
    const items = Board.of(id);
    Board.keep(id);
    if (items.some(({ status }) => status !== "completed")) Board.forget(id);
    const signature = JSON.stringify(items);
    next.set(key, signature);
    if (signature === seen.get(key)) continue;
    if (slug) Events.publish({ topic: "board.changed", data: { slug } });
    else Events.publish({ topic: "domain-board.changed", data: { key } });
  }
  seen = next;
};

export const TeamBoards = {
  all,
  claim,
  domainOf,
  leadOf: (slug: string, sessions: LiveSession[]): LiveSession | undefined => leadOf(crewOf(slug, sessions)),
  of,
  sweep,
};
