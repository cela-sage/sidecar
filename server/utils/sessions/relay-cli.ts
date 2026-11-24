import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import { Host } from "../../../lib/host/index.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { Json } from "../../../lib/json.ts";
import type { RelayRow, RelaySaid, RelayOutcome } from "../../../shared/types/relay.ts";
import type { Delivery } from "../../../shared/types/session.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Projects } from "../projects.ts";
import { TaskCaller } from "../tasks/caller.ts";
import { Domains } from "../tasks/domains.ts";
import { TaskFiles } from "../tasks/file.ts";
import { Teams } from "../tasks/teams.ts";
import { liveSessions } from "./index.ts";
import { deliver as deliverTo, sendToInbox, type SendResult } from "./inbox.ts";
import { isKey, keyOf, registryHome } from "./paths.ts";
import { entryOf, keyFileOf, liveEntries, type RegistryEntry } from "./registry.ts";
import { signed } from "./relay.ts";
import { Roles } from "./roles.ts";
import { Seats } from "./seats.ts";
import { Spawns } from "./spawns.ts";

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
}

export interface RelayStarted {
  key: string;
  note?: string;
}

export interface RelayDomain extends Omit<RelaySend, "who"> {
  domain: string;
}

interface Seated {
  name: string;
  cwd: string;
  agent: string;
  note?: string;
}

const run = promisify(execFile);
const REFUSED: SendResult = { ok: false, reason: "refused-by-inbox" };
const Registry = z.object({ waitingFor: z.string().optional(), status: z.string().optional() });
const Failed = z.object({ stderr: z.string().optional(), message: z.string().optional() }).catch({});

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

const errorOf = (error: unknown): string => {
  const { stderr, message } = Failed.parse(error);
  return String(stderr || message || error).trim();
};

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
    name: name ?? Titles.asLead({ was: Titles.subjectOf(text), token: home.token, slug: team.slug, role }),
    cwd: cwd ?? home.folder,
    agent: seat,
    ...(note ? { note } : {}),
  };
};

const demandBuilder = (me: string, agent?: string): void => {
  const title = me ? Titles.parse(TaskCaller.titleByKey(me) ?? "") : undefined;
  if (title?.role !== "DL" || !agent || Roles.seatOf(agent) !== "IC") return;
  throw new Refusal(
    "a Domain Lead starts no Individual Contributor: a ticket reaches its team through todo, and the team's Accountable Lead starts its own",
    2,
  );
};

const start = async (asked: RelayStart): Promise<RelayStarted> => {
  const { me, text, model, effort, team } = asked;
  demandBuilder(me, team ? (asked.agent ?? Roles.agentOf("IC")) : asked.agent);
  const seat = team ? seated(asked) : undefined;
  const { cwd, name, agent } = seat ?? asked;
  if (!cwd) throw new Refusal("relay --new needs --cwd, or --team to start in its project's folder", 2);
  const held = agent ? Roles.seatOf(agent) : undefined;
  const terms = held ? Seats.termsOf(held) : undefined;
  const runsOn = model ?? terms?.model;
  const runsAt = effort ?? terms?.effort;
  const args = [
    "--bg",
    ...(name ? ["-n", name] : []),
    ...(runsOn ? ["--model", runsOn] : []),
    ...(runsAt ? ["--effort", runsAt] : []),
    ...(agent ? ["--agent", agent] : []),
    signed({ text, from: me }),
  ];
  const { stdout } = await run(Host.binary(), args, { cwd, env: Host.env(), encoding: "utf8" }).catch(
    (error: unknown) => {
      throw new Refusal(errorOf(error), 2);
    },
  );
  const plain = stdout.replace(/\x1b\[[0-9;]*m/g, "");
  const [id = plain.trim()] = plain.match(/\b[0-9a-f]{8}\b/) ?? [];
  if (me && isKey(id)) Spawns.record({ key: id, by: me });
  return { key: id, ...(seat?.note ? { note: seat.note } : {}) };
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
