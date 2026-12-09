import { readFileSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { Json } from "../../../lib/json.ts";
import type { RelayRow, RelaySaid, RelayOutcome } from "../../../shared/types/relay.ts";
import type { Delivery, Place } from "../../../shared/types/session.ts";
import type { TaskFile } from "../../../shared/types/task.ts";
import { Homes } from "../../../shared/utils/homes.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Projects } from "../projects.ts";
import { Allocations } from "../tasks/allocations.ts";
import { TaskCaller, type Caller } from "../tasks/caller.ts";
import { Domains } from "../tasks/domains.ts";
import { TaskFiles } from "../tasks/file.ts";
import { Raises } from "../tasks/raises.ts";
import { Teams } from "../tasks/teams.ts";
import { liveSessions } from "./index.ts";
import { deliver as deliverTo, sendToInbox, type SendResult } from "./inbox.ts";
import { isKey, keyOf, registryHome } from "./paths.ts";
import { entryOf, keyFileOf, liveEntries, type RegistryEntry } from "./registry.ts";
import { Roles } from "./roles.ts";
import { Seating } from "./seating.ts";
import { Seats, type SeatTerms } from "./seats.ts";

export interface RelaySend {
  me: string;
  who: string;
  text: string;
  slug?: string;
  isSelf?: boolean;
}

export interface RelayStart {
  me: string;
  text: string;
  cwd?: string;
  name?: string;
  model?: string;
  effort?: string;
  agent?: string;
  team?: string;
  domain?: string;
  isRaised?: boolean;
}

export interface RelayStarted {
  key: string;
  note?: string;
  raised?: Required<SeatTerms>;
}

export interface RelayDomain extends Omit<RelaySend, "who"> {
  domain: string;
}

interface Seated {
  team: TaskFile;
  name: string;
  cwd: string;
  agent: string;
  note?: string;
}

interface Raised {
  team: TaskFile;
  caller: Caller;
}

const REFUSED: SendResult = { ok: false, reason: "refused-by-inbox" };
const Registry = z.object({ waitingFor: z.string().optional(), status: z.string().optional() });

// The parser drops waiting, the one status that changes how a message should read, so it comes from the file.
const statusOf = (entry: RegistryEntry): string => {
  const raw = Json.parse(Registry, readTextSafe(join(registryHome(), `${entry.pid}.json`)));
  if (!raw) return entry.status || "?";
  return raw.waitingFor ? `waiting (${raw.waitingFor})` : raw.status || "?";
};

const rowOf = (entry: RegistryEntry, me: string): RelayRow => ({
  key: keyOf(entry.id),
  status: statusOf(entry),
  name: entry.name || "(unnamed)",
  cwd: entry.cwd || "",
  isSelf: keyOf(entry.id) === me,
});

const sessions = (): RegistryEntry[] => liveEntries().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

const list = (me: string): RelayRow[] => sessions().map((one) => rowOf(one, me));

const saidOf = (sent: Delivery): RelaySaid => {
  if (sent.delivered) return "delivered";
  return sent.reason === "dropped-as-repeat" ? "dropped" : "refused";
};

export interface RelayWakingOptions {
  asked: RelaySend;
  key: string;
  all: RegistryEntry[];
}

const sendWaking = async ({ asked: { me, who, text, slug }, key, all }: RelayWakingOptions): Promise<RelayOutcome> => {
  const sent = await deliverTo({ key, text, isHis: !me, ...(slug ? { slug } : {}), ...(me ? { from: me } : {}) });
  const entry = entryOf(key);
  if (entry) return { kind: "sent", said: saidOf(sent), row: rowOf(entry, me), woke: true };
  return {
    kind: "unmatched",
    why: `no live session matches ${JSON.stringify(who)}:`,
    rows: all.map((one) => rowOf(one, me)),
  };
};

const deliver = async (target: RegistryEntry, { me, text, slug }: RelaySend): Promise<RelaySaid> => {
  const keyFile = keyFileOf(target.pid);
  const token = keyFile ? readFileSync(keyFile, "utf8").trim() : "";
  const result =
    token && target.messagingSocketPath
      ? await sendToInbox({
          socketPath: target.messagingSocketPath,
          token,
          text,
          ...(slug ? { slug } : {}),
          ...(me ? { from: me } : {}),
        })
      : REFUSED;
  if (result.ok) return "delivered";
  return result.reason === "dropped-as-repeat" ? "dropped" : "refused";
};

const send = async (asked: RelaySend): Promise<RelayOutcome> => {
  const { me, who, text, isSelf } = asked;
  if (isSelf && !me) throw new Refusal("--self needs the conversation this runs in");
  const all = sessions();
  const needle = (isSelf ? me : who).toLowerCase();
  const live = all.filter((one) =>
    isSelf
      ? keyOf(one.id) === me
      : keyOf(one.id) !== me && (keyOf(one.id) === needle || (one.name || "").toLowerCase().includes(needle)),
  );
  if (!live.length && !!text && !isSelf && isKey(needle) && needle !== me)
    return sendWaking({ asked, key: needle, all });
  const [target] = live;
  if (live.length !== 1 || !text || !target) {
    const unmatched = live.length ? "ambiguous, pick a key:" : `no live session matches ${JSON.stringify(who)}:`;
    const why = live.length === 1 ? "nothing to send: pass the text after the session" : unmatched;
    return { kind: "unmatched", why, rows: (live.length ? live : all).map((one) => rowOf(one, me)) };
  }
  return { kind: "sent", said: await deliver(target, asked), row: rowOf(target, me), woke: false };
};

const seated = ({ team: slug = "", text, cwd, name, agent }: RelayStart): Seated => {
  const team = TaskFiles.open(slug);
  if (!Workstreams.isTeam(team.task)) throw new Refusal(`${team.slug} is not a team, because it is in no domain`, 2);
  const home = Projects.find(team.task.project);
  if (!home?.folder) throw new Refusal(`${team.slug} has no project folder to start in`, 2);
  const seat = agent ?? Roles.agentOf("IC");
  const role = Roles.roleOf(seat);
  const note = Teams.isCapped(role)
    ? Teams.noteOf({ team, seat: role, held: Teams.heldBy({ team, sessions: liveSessions(), seat: role }) + 1 })
    : undefined;
  return {
    team,
    name: name ?? Titles.asLead({ was: Titles.subjectOf(text), token: home.token, slug: team.slug, role }),
    cwd: cwd ?? home.folder,
    agent: seat,
    ...(note ? { note } : {}),
  };
};

const demandBuilder = (me: string, agent?: string): void => {
  if (!me || Seating.of(me)?.role !== "DL" || !agent || Roles.seatOf(agent) !== "IC") return;
  throw new Refusal(
    "a Domain Lead starts no Individual Contributor: a ticket reaches its team through todo, and the team's Accountable Lead starts its own",
    2,
  );
};

const raisedFor = ({ me, model, effort }: RelayStart, seat?: Seated): Raised => {
  if (!seat || Roles.seatOf(seat.agent) !== "IC")
    throw new Refusal(
      "--raised starts an Individual Contributor in a team, so it takes --team and no other --agent",
      2,
    );
  if (model || effort)
    throw new Refusal("--raised sets the model and the effort, so it takes no --model or --effort", 2);
  const caller = TaskCaller.of(me);
  Allocations.demand(caller);
  return { team: seat.team, caller };
};

const isInside = (cwd: string, folder: string): boolean => cwd === folder || cwd.startsWith(`${folder}/`);

interface Placing {
  me: string;
  cwd: string;
  seat?: Seated;
  home?: TaskFile;
}

// The one domain of a project that has only one.
const onlyDomainOf = (project: string): string | undefined => {
  const [only, ...more] = Domains.all(project).filter((one) => !Workstreams.isArchived(one.task.state));
  return only && !more.length ? only.task.domain?.toLowerCase() : undefined;
};

// The seat is the launch's, never the name's: a team seats its contributor in itself and --domain seats a lead on that
// domain. Anyone else works where the one who started it sits, in its project and on its domain, or else in the
// project of the folder it starts in, on its domain when the project has one.
const placeOf = ({ me, cwd, seat, home }: Placing): Place => {
  if (seat) return Homes.placeOf(seat.team);
  if (home) return Homes.placeOf(home);
  const mine = me ? Seating.of(me) : undefined;
  const project =
    mine?.project ?? Projects.list().find((one) => one.folders.some((folder) => isInside(cwd, folder)))?.key;
  if (!project) return {};
  const domain = (mine?.project === project ? mine.domain : undefined) ?? onlyDomainOf(project);
  return { project, ...(domain ? { domain } : {}) };
};

// A domain to seat a new conversation on, which starts in its project's folder unless told another.
const domainHomeOf = (slug: string): { home: TaskFile; folder: string } => {
  const home = Domains.bySlug(slug);
  const folder = Projects.find(home.task.project)?.folder;
  if (!folder) throw new Refusal(`${home.slug} has no project folder to start in`, 2);
  return { home, folder };
};

const start = async (asked: RelayStart): Promise<RelayStarted> => {
  const { me, text, team, domain, isRaised } = asked;
  if (team && domain) throw new Refusal("relay --new seats a conversation in a team or on a domain, not both", 2);
  demandBuilder(me, team ? (asked.agent ?? Roles.agentOf("IC")) : asked.agent);
  const seat = team ? seated(asked) : undefined;
  const onDomain = domain ? domainHomeOf(domain) : undefined;
  const raised = isRaised ? raisedFor(asked, seat) : undefined;
  const { name, agent } = seat ?? asked;
  const cwd = seat?.cwd ?? asked.cwd ?? onDomain?.folder;
  if (!cwd) throw new Refusal("relay --new needs --cwd, or --team or --domain to start in its project's folder", 2);
  const held = agent ? Roles.seatOf(agent) : undefined;
  const teamSlug = seat?.team.slug;
  const { model, effort } = raised ? Seats.raised(teamSlug) : asked;
  const onTerms = held === "IC" && !model && !effort;
  const told = onTerms ? Seats.toldAtStart(teamSlug) : raised && Seats.toldRaised(Seats.raised(teamSlug));
  const by = me || "YOU";
  const ran = await Roles.launch({
    ...(held ? { seat: held } : {}),
    ...(agent ? { agent } : {}),
    place: placeOf({ me, cwd, ...(seat ? { seat } : {}), ...(onDomain ? { home: onDomain.home } : {}) }),
    ...(name ? { name } : {}),
    ...(model ? { model } : {}),
    ...(effort ? { effort } : {}),
    ...(me ? { from: me } : { isHis: true }),
    cwd,
    prompt: told ? `${text}\n\n${told}` : text,
    by,
  });
  if ("failed" in ran) throw new Refusal(ran.failed, 2);
  if (!ran.key) throw new Refusal("claude started no conversation the sidecar could name", 2);
  if (raised) Raises.record({ file: raised.team, caller: raised.caller, key: ran.key, team: teamSlug });
  return {
    key: ran.key,
    ...(seat?.note ? { note: seat.note } : {}),
    ...(raised ? { raised: Seats.raised(teamSlug) } : {}),
  };
};

const toDomain = async ({ domain, ...asked }: RelayDomain): Promise<RelayOutcome> => {
  const file = Domains.bySlug(domain);
  const home = Projects.find(file.task.project);
  const lead = home && Roles.leadOf(home, file.task.domain);
  if (!lead)
    throw new Refusal(
      `no Domain Lead of #${file.slug} is running, so start one with relay --new --agent domain-lead`,
      2,
    );
  return send({ ...asked, who: lead.key, slug: file.slug });
};

export const RelayCli = { list, send, start, toDomain };
