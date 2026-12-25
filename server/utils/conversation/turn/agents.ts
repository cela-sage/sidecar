import { statSync } from "node:fs";
import { join } from "node:path";
import { sortBy } from "es-toolkit";
import z from "zod";
import * as Events from "../../../db/events.ts";
import {
  SessionAgentState,
  type SessionAgent,
  type SessionAgentChange,
} from "../../../../shared/types/conversation/status.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { listDir, readJsonRecord } from "../../../../lib/file.ts";
import { projectsHome, teamsHome } from "../list/paths.ts";
import { readRecords, type TranscriptRef } from "../list/transcripts.ts";
import { isObject } from "../../../../lib/text.ts";
import { Json } from "../../../../lib/json.ts";

const Change = z.object({
  id: z.string().min(1),
  state: z.enum(SessionAgentState),
}) satisfies z.ZodType<SessionAgentChange>;

const heard = new Map<string, Map<string, SessionAgentState>>();

// The longest a tool call runs before the harness ends it, so an open turn silent past it is a loop that died.
const STALE_MS = z.coerce.number().positive().catch(600_000).parse(process.env.SIDECAR_SPECIALIST_STALE_MS);
const TAIL_BYTES = 64 * 1024;

interface Stamped<T> {
  size: number;
  mtimeMs: number;
  value: T;
}

// Every list asks for every agent, so a file is read again only once its size or time has moved.
const stamped = <T>(read: (path: string) => T): ((path: string) => Stamped<T> | undefined) => {
  const held = new Map<string, Stamped<T>>();
  return (path) => {
    let stat: { size: number; mtimeMs: number };
    try {
      stat = statSync(path);
    } catch {
      return undefined;
    }
    const hit = held.get(path);
    if (hit && hit.size === stat.size && hit.mtimeMs === stat.mtimeMs) return hit;
    const fresh = { size: stat.size, mtimeMs: stat.mtimeMs, value: read(path) };
    held.set(path, fresh);
    return fresh;
  };
};

// A turn stays open until the model's last message ends without asking for a tool.
const hasEnded = (transcript: string): boolean => {
  const last = readRecords({ path: transcript, from: "tail", bytes: TAIL_BYTES }).findLast(
    (entry) => entry.type === "user" || entry.type === "assistant",
  );
  const stop = Json.record(last?.message)?.stop_reason;
  return last?.type === "assistant" && typeof stop === "string" && stop !== "tool_use";
};

const endOf = stamped(hasEnded);

const ranOf = (transcript: string): SessionAgentState => {
  const read = endOf(transcript);
  if (!read || read.value) return "idle";
  return Date.now() - read.mtimeMs < STALE_MS ? "working" : "idle";
};

type Who = Omit<SessionAgent, "id" | "state">;

// The lead carries no colour because it is the session itself, not one of its agents.
const whoOf = (record: Record<string, unknown> = {}): Who | undefined => {
  const name = Json.text(record.name);
  const color = Json.text(record.color);
  if (!name || !color) return undefined;
  const description = Json.text(record.description);
  return { name, color, ...filled({ description }) };
};

const whoIn = stamped((path) => whoOf(readJsonRecord(path)));

// Its meta and its transcript are both named after the agent id the mod hears it by.
const fromSubagents = (ref: TranscriptRef): SessionAgent[] => {
  const dir = join(projectsHome(), ref.slug, ref.id, "subagents");
  const files = listDir(dir);
  const own = heard.get(ref.key);
  const found = files
    .filter((file) => file.startsWith("agent-") && file.endsWith(".meta.json"))
    .flatMap((file) => {
      const read = whoIn(join(dir, file));
      return read ? [{ id: file.slice("agent-".length, -".meta.json".length), at: read.mtimeMs, who: read.value }] : [];
    });
  return sortBy(found, ["at"]).flatMap(({ id, who }) =>
    who ? [{ id, ...who, state: own?.get(id) ?? ranOf(join(dir, `agent-${id}.jsonl`)) }] : [],
  );
};

// Only a session with a team still on disk has this, so it stands in when subagents/ was pruned.
const fromTeam = (key: string): SessionAgent[] => {
  const config = readJsonRecord(join(teamsHome(), `session-${key}`, "config.json"));
  const members = config?.members;
  if (!Array.isArray(members)) return [];
  return members.flatMap((member: unknown) => {
    const record = isObject(member) ? member : {};
    const [id, who] = [Json.text(record.agentId) ?? "", whoOf(record)];
    return who ? [{ id, ...who, state: heard.get(key)?.get(id) ?? "idle" }] : [];
  });
};

// A respawn under a name keeps that name's place and takes the newest one's state.
const of = (ref: TranscriptRef): SessionAgent[] => {
  const found = fromSubagents(ref);
  const agents = found.length ? found : fromTeam(ref.key);
  const byName = new Map<string, SessionAgent>();
  for (const agent of agents) byName.set(agent.name, agent);
  return [...byName.values()];
};

const hear = (key: string, { id, state }: SessionAgentChange): void => {
  const own = heard.get(key) ?? new Map<string, SessionAgentState>();
  if (own.get(id) === state) return;
  heard.set(key, own.set(id, state));
  Events.publish({ topic: "agent.changed", key, data: { key, id, state } });
};

export const Agents = { Change, hear, of };
