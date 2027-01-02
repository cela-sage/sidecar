import { Refusal } from "../../../../lib/refusal.ts";
import type { RelayRow, RelaySaid, RelayOutcome } from "../../../../shared/types/conversation/relay.ts";
import type { Delivery } from "../../../../shared/types/conversation/status.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { oneLine } from "../../../../shared/utils/text.ts";
import { Projects } from "../../project/index.ts";
import { Domains } from "../../project/domain.ts";
import { TicketTasks } from "../../ticket/card/tasks.ts";
import { SameJob } from "../assignment/same-job.ts";
import { liveSessions } from "../list/index.ts";
import { deliver } from "./inbox.ts";
import { AgentNames } from "./named.ts";
import { Faces } from "../list/avatar.ts";
import { keyOf } from "../list/paths.ts";
import { entryOf, liveEntries, newestFirst, type RegistryEntry } from "../list/registry.ts";
import { Chain } from "../../team/chain.ts";
import { Leads } from "../../team/lead.ts";
import { ProjectLeads } from "../../project/lead.ts";
import { Seating } from "../../team/seating.ts";

export interface RelaySend {
  me: string;
  who: string;
  text: string;
  slug?: string;
  ticket?: string;
  isSelf?: boolean;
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

const statusOf = ({ status, waitingFor }: RegistryEntry): string =>
  waitingFor ? `waiting (${waitingFor})` : (status ?? "?");

// Claude Code names a new chat after the start of its first message, which can end inside a reminder.
const subjectOf = ({ name = "" }: RegistryEntry): string => oneLine(name.split("<system-reminder")[0] ?? "");

const rowOf = (entry: RegistryEntry, me: string): RelayRow => ({
  key: keyOf(entry.id),
  status: statusOf(entry),
  name: subjectOf(entry) || "(unnamed)",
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
  const titles = running.map((one) => ({ key: keyOf(one.id), name: subjectOf(one) }));
  const named = AgentNames.find(who, ...AgentNames.around(me), titles);
  const found = named.length ? named : titles.filter(({ name }) => name.toLowerCase().includes(who.toLowerCase()));
  return found.map(({ key }) => key).filter((key) => key !== me);
};

const list = (me: string): RelayRow[] => agents().map((one) => rowOf(one, me));

const saidOf = (sent: Delivery): RelaySaid => {
  if (sent.delivered) return "delivered";
  return sent.reason === "dropped-as-repeat" ? "dropped" : "refused";
};

const noneNamed = ({ me, who }: RelaySend, all: RegistryEntry[]): RelayOutcome => ({
  kind: "unmatched",
  why: `no live agent matches ${JSON.stringify(who)}:`,
  rows: all.map((one) => rowOf(one, me)),
});

interface RelayReaching {
  asked: RelaySend;
  key: string;
  entry?: RegistryEntry;
  all: RegistryEntry[];
}

// One that fell asleep since it was looked up is woken on the way, which shows as another process.
const reach = async ({ asked, key, entry, all }: RelayReaching): Promise<RelayOutcome> => {
  const { me, text, slug } = asked;
  const sent = await deliver({ key, text, isHandover: true, ...filled({ slug, from: me }) });
  const now = entryOf(key);
  if (!now) return noneNamed(asked, all);
  const woke = now.pid !== entry?.pid;
  return { kind: "sent", said: saidOf(sent), row: rowOf(woke ? now : entry, me), woke };
};

const send = async (asked: RelaySend): Promise<RelayOutcome> => {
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
  Chain.demand({ from: me, to: one.key });
  const ticket = TicketTasks.toHand(asked.ticket);
  if (ticket) SameJob.demand({ key: one.key, ticket });
  const outcome = await reach({ asked, all, ...one });
  if (ticket && outcome.kind === "sent" && outcome.said === "delivered") SameJob.land({ key: outcome.row.key, ticket });
  return outcome;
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

export const RelayCli = { list, send, toDomain, toProject };
