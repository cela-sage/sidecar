import { Refusal } from "../../../lib/refusal.ts";
import type { ChannelPost } from "../../../shared/types/channel.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import type {
  BoardItem,
  BoardsRead,
  DomainBoard,
  DomainList,
  DomainTeam,
  TeamBoard,
  TeamTask,
} from "../../../shared/types/board.ts";
import { Seated, type NamedWork } from "../../../shared/utils/seated.ts";
import { Subtasks } from "../../../shared/utils/subtasks.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { filled } from "../../../shared/utils/filled.ts";
import * as Events from "../../db/events.ts";
import { ChannelFold } from "../channel/fold.ts";
import { ChannelStore } from "../channel/store.ts";
import { Projects } from "../project/index.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { TaskFiles } from "../workstream/file.ts";
import { Board, type Claimed } from "../board/file.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { keyOf } from "../conversation/list/paths.ts";
import { liveEntries } from "../conversation/list/registry.ts";
import { Seating } from "./seating.ts";
import { LastTicket } from "../tasks/last-ticket.ts";
import { Worked } from "../conversation/worked/turns.ts";

export interface Claim {
  given: string;
  session: string;
  id?: string;
}

const DENIED: Record<Extract<Claimed, { deny: string }>["deny"], string> = {
  gone: "that task is not on the board any more",
  busy: "the Accountable Lead is changing that task right now, so claim it again",
  taken: "that task already has an owner",
  none: "no [AI] task on the board is free and unblocked, so ask your Accountable Lead",
  user: "that task is a [USER] item, which only the user does, so leave it to them",
  waiting: "that task is a [WAIT] item, which waits on someone outside the team, so it is not yours to take",
};

const crewOf = (ticket: string | NamedWork, sessions: LiveSession[]): LiveSession[] =>
  sessions.filter((one) => Seated.worksOn(one.seat, ticket));

const leadOf = (crew: LiveSession[]): LiveSession | undefined =>
  Seated.latestFirst(crew.filter((one) => one.seat?.role === "AL"))[0];

// The AL writes an owner by name in its native list and a claim writes the key, so both read as the key.
const ownerOf = (owner: string, crew: LiveSession[]): string => {
  const low = owner.toLowerCase();
  return crew.find((one) => one.key === low || one.agent?.name.toLowerCase() === low)?.key ?? owner;
};

// Only an agent's last post counts, because a later post takes its finished mark away. The stored posts already
// fold a clear or a respawn onto the new key, so the board reads them and never syncs the channel or builds its members.
const finishedBy = (slug: string): Set<string> => {
  const last = new Map<string, ChannelPost>();
  for (const post of ChannelFold.fold(ChannelStore.read(slug)).posts.values()) last.set(post.by, post);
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
  const finished = finishedBy(slug);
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
  if (!lead || !sessionId) return { slug, tasks: [], ...filled({ runBy }) };
  return { slug, lead: lead.key, tasks: tasksOf({ slug, items: listOf(sessionId), crew }) };
};

const isOpenTeam = (file: TaskFile): boolean => Workstreams.isTeam(file.task) && Workstreams.isLive(file);

const isDomainOf = (file: TaskFile, { task }: TaskFile): boolean =>
  Workstreams.isDomain(file.task) && file.task.project === task.project && file.task.domain === task.domain;

const runByOf = (team: TaskFile, files: TaskFile[]): string | undefined =>
  files.find((one) => isDomainOf(one, team))?.slug;

export interface DomainListsOptions {
  domain: TaskFile;
  sessions: LiveSession[];
}

// An archived conversation can leave an unfinished list on disk for ever, so only a conversation still in the tree counts.
const listsOf = ({ domain, sessions }: DomainListsOptions): DomainList[] => {
  const { project = "", domain: word = "" } = domain.task;
  const key = Projects.named(project)?.key ?? project;
  const leads = sessions.filter(
    (one) =>
      (!one.archived || one.presence === "online") &&
      one.seat?.role === "DL" &&
      one.seat.project === key &&
      one.seat.domain?.toLowerCase() === word.toLowerCase(),
  );
  return Seated.latestFirst(leads).flatMap((one): DomainList[] => {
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
          lists: listsOf({ domain: one, sessions }),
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

// A builder that claims a task already works on it, so the board change that follows never clears it as a new ticket.
const claim = async ({ given, session, id }: Claim): Promise<{ slug: string; item: BoardItem }> => {
  const file = TaskFiles.open(given, session || undefined);
  const { key } = TaskCaller.of(session);
  const crew = crewOf(file, liveSessions());
  if (!key || !crew.some((one) => one.key === key))
    throw new Refusal(`you are not on ${file.slug}'s team, so its board is not yours to claim from`, 2);
  const lead = leadOf(crew);
  const sessionId = lead && Worked.sessionIdOf(lead.key);
  if (!sessionId) throw new Refusal(`${file.slug} has no Accountable Lead yet, so it has no board`, 2);
  const claimed = await Board.claim({ sessionId, owner: key, ...filled({ id }) });
  if ("deny" in claimed) throw new Refusal(DENIED[claimed.deny], 2);
  LastTicket.keep(key, Subtasks.ticketOf(claimed.item));
  return { slug: file.slug, item: claimed.item };
};

let seen = new Map<string, string>();

// A lead ticks with its native TaskUpdate, which never reaches the server, and the list is gone seconds after the last tick.
const sweep = (): void => {
  const next = new Map<string, string>();
  const seats = Seating.all();
  for (const { id } of liveEntries()) {
    const key = keyOf(id);
    const seat = seats.get(key);
    const slug = seat?.role === "AL" ? seat.team : undefined;
    if (!slug && seat?.role !== "DL") continue;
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
