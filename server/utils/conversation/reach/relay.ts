import { Refusal } from "../../../../lib/refusal.ts";
import type { RelayRow, RelaySaid, RelayOutcome } from "../../../../shared/types/conversation/relay.ts";
import type { Delivery, Seat } from "../../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../../shared/types/workstream/state.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Projects } from "../../project/index.ts";
import { Allocations } from "../../team/allocations.ts";
import { TaskCaller, type Caller } from "../../workstream/caller.ts";
import { Domains } from "../../project/domain.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { Raises } from "../../tasks/raises.ts";
import { TicketTasks } from "../../ticket/card/tasks.ts";
import { Teams } from "../../tasks/teams.ts";
import { liveSessions } from "../list/index.ts";
import { deliver as deliverTo, sendTo } from "./inbox.ts";
import { bySidecar } from "./marker.ts";
import { AgentNames } from "./named.ts";
import { Faces } from "../list/avatar.ts";
import { keyOf } from "../list/paths.ts";
import { entryOf, liveEntries, newestFirst, type RegistryEntry } from "../list/registry.ts";
import { Chain } from "../../team/chain.ts";
import { Leads } from "../../team/lead.ts";
import { Places, type Where } from "../../team/place.ts";
import { Probes } from "../process/probe.ts";
import { Roles } from "../process/role.ts";
import { ProjectHome } from "../../project/home.ts";
import { ProjectLeads } from "../../project/lead.ts";
import { Seating } from "../../team/seating.ts";
import { Seats, type SeatTerms } from "../../team/seats.ts";

export interface RelaySend {
  me: string;
  who: string;
  text: string;
  slug?: string;
  ticket?: string;
  isSelf?: boolean;
}

export interface RelayStart extends Where {
  me: string;
  text: string;
  cwd?: string;
  model?: string;
  effort?: string;
  agent?: string;
  isRaised?: boolean;
  probe?: string;
}

export interface RelayStarted {
  key: string;
  cwd: string;
  note?: string;
  raised?: Required<SeatTerms>;
}

export interface RelayDomain extends Omit<RelaySend, "ticket" | "who"> {
  domain: string;
}

export interface RelayProject extends Omit<RelaySend, "ticket" | "who"> {
  project: string;
}

interface Found {
  key: string;
  entry?: RegistryEntry;
}

interface Seated {
  seat: Seat;
  cwd: string;
  probe?: string;
  team?: TaskFile;
  ticket?: TaskFile;
  agent?: string;
  note?: string;
}

interface Raised {
  team: TaskFile;
  caller: Caller;
}

const statusOf = ({ status, waitingFor }: RegistryEntry): string =>
  waitingFor ? `waiting (${waitingFor})` : (status ?? "?");

const rowOf = (entry: RegistryEntry, me: string): RelayRow => ({
  key: keyOf(entry.id),
  status: statusOf(entry),
  name: entry.name || "(unnamed)",
  cwd: entry.cwd || "",
  isSelf: keyOf(entry.id) === me,
});

const rowAt = ({ key, entry }: Found, me: string): RelayRow =>
  entry ? rowOf(entry, me) : { key, status: "offline", name: Faces.nameOf(key), cwd: "", isSelf: false };

const agents = (): RegistryEntry[] => {
  const seats = Seating.all();
  return newestFirst(liveEntries()).filter(({ id }) => seats.has(keyOf(id)));
};

/** A key or a name means that agent wherever it stands, and only a word nobody goes by is looked for in what agents work on. */
const calledBy = ({ me, who }: RelaySend, running: RegistryEntry[]): string[] => {
  const everyone = liveSessions().map(({ agent, key, seat }) => ({ key, name: agent?.name, project: seat.project }));
  const mine = Seating.of(me)?.project;
  const near = everyone.filter(({ project }) => project === mine);
  const titles = running.map(({ id, name = "" }) => ({ key: keyOf(id), name }));
  const named = AgentNames.find(who, near, everyone, titles);
  const found = named.length ? named : titles.filter(({ name }) => name.toLowerCase().includes(who.toLowerCase()));
  return found.map(({ key }) => key).filter((key) => key !== me);
};

const list = (me: string): RelayRow[] => agents().map((one) => rowOf(one, me));

const saidOf = (sent: Delivery): RelaySaid => {
  if (sent.delivered) return "delivered";
  return sent.reason === "dropped-as-repeat" ? "dropped" : "refused";
};

export interface RelayWakingOptions {
  asked: RelaySend;
  key: string;
  all: RegistryEntry[];
}

const noneNamed = ({ me, who }: RelaySend, all: RegistryEntry[]): RelayOutcome => ({
  kind: "unmatched",
  why: `no live agent matches ${JSON.stringify(who)}:`,
  rows: all.map((one) => rowOf(one, me)),
});

const sendWaking = async ({ asked, key, all }: RelayWakingOptions): Promise<RelayOutcome> => {
  const { me, text, slug } = asked;
  const sent = await deliverTo({ key, text, isHandover: true, ...filled({ slug, from: me }) });
  const entry = entryOf(key);
  if (entry) return { kind: "sent", said: saidOf(sent), row: rowOf(entry, me), woke: true };
  return noneNamed(asked, all);
};

const deliver = async (target: RegistryEntry, { me, text, slug }: RelaySend): Promise<RelaySaid> =>
  saidOf(await sendTo(target, { text: me ? text : bySidecar(text), isHandover: true, ...filled({ slug, from: me }) }));

const sendTold = async (asked: RelaySend): Promise<RelayOutcome> => {
  const { me, text, isSelf } = asked;
  if (isSelf && !me) throw new Refusal("only a conversation writes to itself");
  const all = agents();
  const found = (isSelf ? [me] : calledBy(asked, all)).flatMap((key) => {
    const entry = all.find(({ id }) => keyOf(id) === key);
    return entry || Seating.of(key) ? [{ key, entry }] : [];
  });
  const [one, ...more] = found;
  if (!one) return noneNamed(asked, all);
  if (more.length)
    return { kind: "unmatched", why: "ambiguous, pick a key:", rows: found.map((each) => rowAt(each, me)) };
  if (!text)
    return { kind: "unmatched", why: "nothing to send: pass the text after the agent", rows: [rowAt(one, me)] };
  const { key, entry } = one;
  Chain.demand({ from: me, to: key });
  if (!entry) return sendWaking({ asked, key, all });
  return { kind: "sent", said: await deliver(entry, asked), row: rowOf(entry, me), woke: false };
};

const handedOver = (ticket?: string): TaskFile | undefined =>
  ticket ? TaskFiles.openTicket(ticket, ", so nobody builds it") : undefined;

const send = async (asked: RelaySend): Promise<RelayOutcome> => {
  const ticket = handedOver(asked.ticket);
  const outcome = await sendTold(asked);
  if (ticket && outcome.kind === "sent" && outcome.said === "delivered") TicketTasks.hand(ticket, outcome.row.key);
  return outcome;
};

const isBuilder = (agent?: string): boolean => !!agent && Roles.seatOf(agent) === "IC";

const seated = async (asked: RelayStart): Promise<Seated> => {
  const { domain, team: teamAsked, ticket: ticketAsked } = asked;
  const where = Places.workstreamOf(teamAsked ? filled({ domain, team: teamAsked }) : asked);
  const ticket = handedOver(ticketAsked);
  const agent = asked.agent ?? Places.builderAt(where);
  const seat = Places.seatOf({ where, ...filled({ agent }) });
  const home = seat.project ? Projects.find(seat.project) : undefined;
  const probe = Probes.ownerOf(asked);
  if (home && home.folders.length > 1 && isBuilder(agent) && !asked.cwd && !probe)
    throw new Refusal(
      `${home.name} has ${home.folders.length} folders, so say in \`cwd\` which one the job changes: ${home.folders.join(" or ")}`,
      2,
    );
  const cwd = asked.cwd ?? probe ?? (await ProjectHome.folderFor(seat));
  if (!cwd) throw new Refusal(`${where.slug} has no project folder to start in, so give its \`cwd\``, 2);
  const team = seat.team ? TaskFiles.open(seat.team) : undefined;
  const { role } = seat;
  const capped = team && Teams.isCapped(role) ? { team, role } : undefined;
  const note =
    capped &&
    Teams.noteOf({
      team: capped.team,
      seat: capped.role,
      held: Teams.heldBy({ team: capped.team, sessions: liveSessions(), seat: capped.role }) + 1,
    });
  return {
    seat,
    cwd,
    ...filled({ probe, team, ticket, agent, note }),
  };
};

const demandBuilder = (me: string, agent?: string): void => {
  if (!me || Seating.of(me)?.role !== "DL" || !isBuilder(agent)) return;
  throw new Refusal(
    "a Domain Lead starts no Individual Contributor: a ticket reaches its team through todo, and the team's Accountable Lead starts its own",
    2,
  );
};

const raisedFor = ({ me, model, effort }: RelayStart, { team, agent }: Seated): Raised => {
  if (!team || !isBuilder(agent))
    throw new Refusal(
      "`raised` starts an Individual Contributor in a team, so it takes a `team` and no other `agent`",
      2,
    );
  if (model || effort)
    throw new Refusal("`raised` sets the model and the effort, so it takes no `model` or `effort`", 2);
  const caller = TaskCaller.of(me);
  Allocations.demand(caller);
  return { team, caller };
};

const start = async (asked: RelayStart): Promise<RelayStarted> => {
  const { me, text, isRaised } = asked;
  const placed = await seated(asked);
  const { seat, team, ticket, cwd, agent, note, probe } = placed;
  demandBuilder(me, agent);
  const raised = isRaised ? raisedFor(asked, placed) : undefined;
  const teamSlug = team?.slug;
  const { model, effort } = raised ? Seats.raised(teamSlug) : asked;
  const onTerms = isBuilder(agent) && !model && !effort;
  const told = onTerms ? Seats.toldAtStart(teamSlug) : raised && Seats.toldRaised(Seats.raised(teamSlug));
  const ran = await Roles.launch({
    seat,
    ...filled({ agent, model, effort, from: me }),
    cwd,
    ...filled({ probe }),
    prompt: told ? `${text}\n\n${told}` : text,
    by: me || "YOU",
  });
  if ("failed" in ran) throw new Refusal(ran.failed, 2);
  if (!ran.key) throw new Refusal("claude started no conversation Sidecar could name", 2);
  if (ticket) TicketTasks.hand(ticket, ran.key);
  if (raised) Raises.record({ file: raised.team, caller: raised.caller, key: ran.key, team: teamSlug });
  return {
    key: ran.key,
    cwd,
    ...filled({ note }),
    ...(raised ? { raised: Seats.raised(teamSlug) } : {}),
  };
};

const toDomain = async ({ domain, ...asked }: RelayDomain): Promise<RelayOutcome> => {
  const file = Domains.bySlug(domain);
  const [lead] = Leads.of(file, liveSessions());
  if (!lead) throw new Refusal(`#${file.slug} has no Domain Lead yet, so \`start\` one with \`agent\` domain-lead`, 2);
  return send({ ...asked, who: lead.key, slug: file.slug });
};

const toProject = async ({ project, ...asked }: RelayProject): Promise<RelayOutcome> => {
  const home = Projects.named(project);
  if (!home)
    throw new Refusal(
      `no project '${project}'. One of: ${Projects.list()
        .map(({ key }) => key)
        .join(", ")}`,
      2,
    );
  const lead = ProjectLeads.lasting(home.key);
  if (lead) return send({ ...asked, who: lead.key });
  const { me, text } = asked;
  const ran = await ProjectLeads.start({ project: home.key, text, ...filled({ from: me }) });
  if (!ran.started) throw new Refusal(`nobody leads ${home.name} yet, and its lead did not start: ${ran.reason}`, 2);
  const row = {
    key: ran.key ?? "",
    status: "starting",
    name: home.lead?.name ?? home.name,
    cwd: home.folders[0] ?? "",
  };
  return { kind: "sent", said: "delivered", row: { ...row, isSelf: false }, woke: true };
};

export const RelayCli = { list, send, start, toDomain, toProject };
