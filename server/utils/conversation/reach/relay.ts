import { readFileSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { readTextSafe } from "../../../../lib/file.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import { Json } from "../../../../lib/json.ts";
import type { RelayRow, RelaySaid, RelayOutcome } from "../../../../shared/types/conversation/relay.ts";
import type { Delivery, Seat } from "../../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../../shared/types/workstream/state.ts";
import { Projects } from "../../project/index.ts";
import { Allocations } from "../../team/allocations.ts";
import { TaskCaller, type Caller } from "../../workstream/caller.ts";
import { Domains } from "../../project/domain.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { Raises } from "../../tasks/raises.ts";
import { Teams } from "../../tasks/teams.ts";
import { liveSessions } from "../list/index.ts";
import { deliver as deliverTo, sendToInbox, type SendResult } from "./inbox.ts";
import { bySidecar } from "./marker.ts";
import { isKey, keyOf, registryHome } from "../list/paths.ts";
import { entryOf, keyFileOf, liveEntries, type RegistryEntry } from "../list/registry.ts";
import { Places, type Where } from "../../team/place.ts";
import { Probes } from "../process/probe.ts";
import { Roles } from "../process/role.ts";
import { Seating } from "../../team/seating.ts";
import { Seats, type SeatTerms } from "../../team/seats.ts";

export interface RelaySend {
  me: string;
  who: string;
  text: string;
  slug?: string;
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

export interface RelayDomain extends Omit<RelaySend, "who"> {
  domain: string;
}

interface Seated {
  seat: Seat;
  cwd: string;
  probe?: string;
  team?: TaskFile;
  agent?: string;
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
  const sent = await deliverTo({ key, text, ...(slug ? { slug } : {}), ...(me ? { from: me } : {}) });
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
          text: me ? text : bySidecar(text),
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

const seated = (asked: RelayStart): Seated => {
  const where = Places.workstreamOf(asked);
  const agent = asked.agent ?? Places.builderAt(where);
  const seat = Places.seatOf({ where, ...(agent ? { agent } : {}) });
  const home = seat.project ? Projects.find(seat.project) : undefined;
  const probe = Probes.ownerOf(asked);
  const cwd = asked.cwd ?? probe ?? home?.folder;
  if (!cwd) throw new Refusal(`${where.slug} has no project folder to start in, so pass --cwd`, 2);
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
    ...(probe ? { probe } : {}),
    ...(team ? { team } : {}),
    ...(agent ? { agent } : {}),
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

const isBuilder = (agent?: string): boolean => !!agent && Roles.seatOf(agent) === "IC";

const raisedFor = ({ me, model, effort }: RelayStart, { team, agent }: Seated): Raised => {
  if (!team || !isBuilder(agent))
    throw new Refusal(
      "--raised starts an Individual Contributor in a team, so it takes --team and no other --agent",
      2,
    );
  if (model || effort)
    throw new Refusal("--raised sets the model and the effort, so it takes no --model or --effort", 2);
  const caller = TaskCaller.of(me);
  Allocations.demand(caller);
  return { team, caller };
};

const start = async (asked: RelayStart): Promise<RelayStarted> => {
  const { me, text, isRaised } = asked;
  const placed = seated(asked);
  const { seat, team, cwd, agent, note, probe } = placed;
  demandBuilder(me, agent);
  const raised = isRaised ? raisedFor(asked, placed) : undefined;
  const teamSlug = team?.slug;
  const { model, effort } = raised ? Seats.raised(teamSlug) : asked;
  const onTerms = isBuilder(agent) && !model && !effort;
  const told = onTerms ? Seats.toldAtStart(teamSlug) : raised && Seats.toldRaised(Seats.raised(teamSlug));
  const ran = await Roles.launch({
    seat,
    ...(agent ? { agent } : {}),
    ...(model ? { model } : {}),
    ...(effort ? { effort } : {}),
    ...(me ? { from: me } : {}),
    cwd,
    ...(probe ? { probe } : {}),
    prompt: told ? `${text}\n\n${told}` : text,
    by: me || "YOU",
  });
  if ("failed" in ran) throw new Refusal(ran.failed, 2);
  if (!ran.key) throw new Refusal("claude started no conversation Sidecar could name", 2);
  if (raised) Raises.record({ file: raised.team, caller: raised.caller, key: ran.key, team: teamSlug });
  return {
    key: ran.key,
    cwd,
    ...(note ? { note } : {}),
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
