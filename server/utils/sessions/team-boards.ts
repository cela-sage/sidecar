import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { Channel, ChannelPost } from "../../../shared/types/channel.ts";
import type { LiveSession } from "../../../shared/types/session.ts";
import type { BoardItem, TeamBoard, TeamTask } from "../../../shared/types/turn.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import * as Events from "../../db/events.ts";
import { Channels } from "../channels/index.ts";
import { TaskCaller } from "../tasks/caller.ts";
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

const crewOf = (slug: string, sessions: LiveSession[]): LiveSession[] =>
  sessions.filter((one) => {
    const title = titleOf(one);
    return !!title && Titles.belongsTo(title, slug);
  });

const leadOf = (crew: LiveSession[]): LiveSession | undefined =>
  crew
    .filter((one) => titleOf(one)?.role === "AL")
    .toSorted(
      (a, b) =>
        Number(b.presence === "online") - Number(a.presence === "online") || (b.lastActive ?? 0) - (a.lastActive ?? 0),
    )[0];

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

const tasksOf = (slug: string, items: BoardItem[], crew: LiveSession[]): TeamTask[] => {
  const owned = items.map((item) => (item.owner ? { ...item, owner: ownerOf(item.owner, crew) } : item));
  if (!owned.some(isOwnedOpen)) return owned;
  const finished = finishedBy(Channels.read(slug));
  return owned.map((item) =>
    isOwnedOpen(item) && finished.has(item.owner ?? "") ? { ...item, isVerifying: true } : item,
  );
};

const boardOf = (slug: string, sessions: LiveSession[]): TeamBoard => {
  const crew = crewOf(slug, sessions);
  const lead = leadOf(crew);
  const sessionId = lead && Worked.sessionIdOf(lead.key);
  if (!lead || !sessionId) return { slug, tasks: [] };
  const live = Board.of(sessionId);
  return { slug, lead: lead.key, tasks: tasksOf(slug, live.length ? live : Board.keptOf(sessionId), crew) };
};

const all = (): Record<string, TeamBoard> => {
  const sessions = liveSessions();
  const teams = TaskFiles.all().filter(({ task }) => Workstreams.isTeam(task) && !Workstreams.isArchived(task.state));
  return Object.fromEntries(teams.map(({ slug }) => [slug, boardOf(slug, sessions)]));
};

const of = (slug: string): TeamBoard => boardOf(slug, liveSessions());

const claim = async ({ given, session, id }: Claim): Promise<{ slug: string; item: BoardItem }> => {
  const file = TaskFiles.open(given, session || undefined);
  const { key } = TaskCaller.of(session);
  const crew = crewOf(file.slug, liveSessions());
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

// An AL ticks with its native TaskUpdate, which never reaches the server, and the list is gone seconds after the last tick.
const sweep = (): void => {
  const next = new Map<string, string>();
  for (const { id, name } of liveEntries()) {
    const title = name ? Titles.parse(name) : undefined;
    const slug = title?.role === "AL" ? Titles.wordAfterRole(title) : undefined;
    if (!slug) continue;
    const items = Board.of(id);
    Board.keep(id);
    if (items.some(({ status }) => status !== "completed")) Board.forget(id);
    const signature = JSON.stringify(items);
    next.set(keyOf(id), signature);
    if (signature !== seen.get(keyOf(id))) Events.publish({ topic: "board.changed", data: { slug } });
  }
  seen = next;
};

export const TeamBoards = { all, claim, of, sweep };
