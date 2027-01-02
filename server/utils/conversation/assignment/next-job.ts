import { omit } from "es-toolkit";
import { isDir } from "../../../../lib/file.ts";
import { SidecarConfig } from "../../../../lib/config.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import type { Seat } from "../../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../../shared/types/workstream/state.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Seated } from "../../../../shared/utils/seated.ts";
import { ChannelOffline } from "../../channel/offline.ts";
import { ProjectHome } from "../../project/home.ts";
import { Raises } from "../../tasks/raises.ts";
import { Chain } from "../../team/chain.ts";
import { Efforts } from "../../team/efforts.ts";
import { Seating } from "../../team/seating.ts";
import { Seats } from "../../team/seats.ts";
import { TicketTasks } from "../../ticket/card/tasks.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { CompactSummary } from "../compact/summary.ts";
import { Faces } from "../list/avatar.ts";
import { Presences } from "../list/presence.ts";
import { transcriptOf } from "../list/transcripts.ts";
import { Lifecycle } from "../process/lifecycle.ts";
import { FreshStart } from "../reach/fresh.ts";
import { AgentNames } from "../reach/named.ts";
import { isAttached } from "../sleep/attached.ts";
import { Naps } from "../sleep/naps.ts";
import { AssignmentBook } from "./book.ts";
import { Builders } from "./builder.ts";
import { LastTurn } from "./last-turn.ts";
import type { AgentAsked, AgentStarted } from "./new-agent.ts";

export interface NextJobAsked extends Omit<AgentAsked, "probe"> {
  to: string;
}

interface Builder {
  key: string;
  name: string;
  seat: Seat;
  team: TaskFile;
}

interface Given {
  builder: Builder;
  me: string;
  ticket?: TaskFile;
}

const CLOSES_MS = 180_000;

const given = new Set<string>();

const callerOf = (me: string): string => (me ? Faces.nameOf(me) : SidecarConfig.user());

const builderOf = ({ me, to, team, domain, agent }: NextJobAsked): Builder => {
  Builders.demandStarter(me);
  const key = AgentNames.keyOf(to, ...AgentNames.around(me));
  const seat = key ? Seating.of(key) : undefined;
  if (!key || !seat) throw new Refusal(`no agent of Sidecar's goes by ${JSON.stringify(to)}`, 2);
  const name = Faces.nameOf(key);
  if (seat.role !== "IC" || !seat.team)
    throw new Refusal(`${name} is no Individual Contributor, so \`send\` it what you need in the chat it has`, 2);
  Chain.demand({ from: me, to: key });
  const mine = me ? Seating.of(me) : undefined;
  if (mine && (mine.role === "IC" || !Seated.hasInView({ seat: mine, other: seat, teams: new Map() })))
    throw new Refusal(`${name} gets its jobs from its own Accountable Lead or from its Project Lead`, 2);
  const file = TaskFiles.open(seat.team);
  if (domain || agent || (team && TaskFiles.open(team).slug !== file.slug))
    throw new Refusal(`${name} keeps its seat in ${file.slug}, so leave out \`team\`, \`domain\` and \`agent\``, 2);
  return { key, name, seat, team: file };
};

const folderFor = async ({ seat }: Builder, asked?: string): Promise<string | undefined> => {
  if (asked && !isDir(asked)) throw new Refusal(`the folder ${asked} does not exist`, 2);
  if (asked || seat.probe) return asked;
  Builders.demandOneFolder(seat);
  return ProjectHome.folderFor(seat);
};

const demandFree = async ({ key, name, team }: Builder): Promise<void> => {
  const [open] = ChannelOffline.openIn(team.slug, key);
  if (open) throw new Refusal(`${name} still has work open: ${open.what}`, 2);
  if (await isAttached(key)) throw new Refusal(`${name}'s chat is open in a terminal, so it can't start anew`, 2);
};

const lastTurnOf = async ({ builder: { key, name, team }, me }: Given): Promise<void> => {
  const taken = await LastTurn.ask({
    key,
    by: me || "YOU",
    slug: team.slug,
    text: `${callerOf(me)} has a new job for you, which starts in an empty chat, so this is your last turn in this one. ${LastTurn.KEEP} Then close in one line here and start nothing new.`,
  });
  const why = taken ? await LastTurn.over(taken) : "Its inbox refused the message";
  if (why) throw new Refusal(`${why}, so ${name} did not start the new job`, 2);
};

const closed = async (one: Given): Promise<void> => {
  const { builder } = one;
  const { key, name } = builder;
  if (!(await LastTurn.waitFor(() => !ChannelOffline.isGoing(key) && !Naps.isFalling(key), CLOSES_MS)))
    throw new Refusal(`${name} is still closing its last job, so start this one in a minute`, 2);
  await demandFree(builder);
  if (Presences.ofKey(key) !== "online") return;
  await lastTurnOf(one);
  await demandFree(builder);
  await Lifecycle.stopped(key);
};

const beforeOf = (ticket: TaskFile, chat: string): string => {
  const path = transcriptOf(chat)?.path;
  const summary = CompactSummary.latest(chat);
  return [
    `You built ${ticket.slug} before, in an earlier chat.${path ? ` All of it stands in ${path}, for what you find nowhere else.` : ""}`,
    ...(summary ? [`<earlier-chat>\n${summary}\n</earlier-chat>`] : []),
  ].join("\n");
};

const noteOf = ({ me, ticket }: Given, chat?: string): string =>
  [
    "<system-reminder>",
    `${callerOf(me)} gave you this as a new job, so the chat is empty and your memory holds what you kept from the ones before.`,
    ...(ticket && chat ? [beforeOf(ticket, chat)] : []),
    "</system-reminder>",
  ].join("\n");

const begin = async (asked: NextJobAsked, builder: Builder): Promise<AgentStarted> => {
  const { me, text, isRaised, model, effort } = asked;
  const { key, name, seat, team } = builder;
  const by = me || "YOU";
  const ticket = TicketTasks.toHand(asked.ticket);
  const chat = ticket && AssignmentBook.chatOn({ key, ticket: ticket.slug });
  if (ticket && chat === key)
    throw new Refusal(`${name} built ${ticket.slug} in the chat it has now, so \`send\` it there and it goes on`, 2);
  const raiser = isRaised ? Builders.raiserOf(asked) : undefined;
  const terms = raiser ? Seats.raised(team.slug) : Seats.termsOf("IC", team.slug);
  const one = { builder, me, ...filled({ ticket }) };
  const cwd = await folderFor(builder, asked.cwd);
  const plan = await FreshStart.planOf({
    key,
    prompt: `${text}\n\n${noteOf(one, chat)}`,
    tier: { model: model ?? terms.model, effort: effort ?? terms.effort },
    ...filled({ cwd, from: me, told: raiser && Seats.toldRaised(terms) }),
  });
  await closed(one);
  Efforts.forget(key);
  Seats.release(key);
  Naps.over(key);
  Seating.sit(key, omit(seat, ["ticket"]));
  const { to } = await FreshStart.run({
    plan: { ...plan, name: undefined },
    by,
    kind: "assign",
    keep: (moved) => AssignmentBook.begin({ ...moved, by, ...filled({ ticket: ticket?.slug }) }),
  });
  if (ticket) TicketTasks.hand(ticket, to);
  if (raiser) Raises.record({ file: team, caller: raiser, key: to, team: team.slug });
  return {
    key: to,
    cwd: plan.cwd,
    note: `${name} starts it in an empty chat, with its memory`,
    ...(raiser ? { raised: Seats.raised(team.slug) } : {}),
  };
};

const start = async (asked: NextJobAsked): Promise<AgentStarted> => {
  const builder = builderOf(asked);
  const { key, name } = builder;
  if (given.has(key)) throw new Refusal(`${name} is just being given another job`, 2);
  given.add(key);
  return begin(asked, builder).finally(() => given.delete(key));
};

export const NextJob = { start };
