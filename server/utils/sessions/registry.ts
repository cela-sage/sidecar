import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { SessionStatus } from "../../../shared/types/session.ts";
import { readTextSafe } from "../../../lib/files.ts";
import { Moves } from "./moves.ts";
import { isSessionId, keyOf, registryHome } from "./paths.ts";
import { isObject } from "../../../lib/text.ts";

export interface RegistryEntry {
  pid: number;
  id: string;
  cwd?: string;
  name?: string;
  status?: SessionStatus;
  statusUpdatedAt?: number;
  waitingFor?: string;
  updatedAt?: number;
  startedAt?: number;
  version?: string;
  messagingSocketPath?: string;
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && !!value.trim() ? value.trim() : undefined;
}

function num(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

// Waiting is a permission prompt or a question on screen, so the turn is paused on the person.
export function statusOf(value: unknown): SessionStatus | undefined {
  return value === "busy" || value === "idle" || value === "waiting" ? value : undefined;
}

// Signal 0 tests for the process without touching it; EPERM means alive but owned by someone else.
export function isAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

function parse(path: string): RegistryEntry | undefined {
  const raw = readTextSafe(path);
  if (!raw) return undefined;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (!isObject(value)) return undefined;
  const record = value as Record<string, unknown>;
  const pid = num(record.pid);
  const id = text(record.sessionId);
  if (!pid || !id || !isSessionId(id)) return undefined;
  return {
    pid,
    id,
    cwd: text(record.cwd),
    name: text(record.name),
    status: statusOf(record.status),
    statusUpdatedAt: num(record.statusUpdatedAt),
    waitingFor: text(record.waitingFor),
    updatedAt: num(record.updatedAt) || num(record.startedAt),
    startedAt: num(record.startedAt),
    version: text(record.version),
    messagingSocketPath: text(record.messagingSocketPath),
  };
}

// A session that resumed under a new pid leaves the old file behind, so the newest write wins.
function newest(a: RegistryEntry, b: RegistryEntry): RegistryEntry {
  return (b.updatedAt || 0) > (a.updatedAt || 0) ? b : a;
}

// As the processes wrote them, past any hold, since this is how the server sees a process take a new id.
export function runningEntries(): RegistryEntry[] {
  let names: string[];
  try {
    names = readdirSync(registryHome());
  } catch {
    return [];
  }
  return names.flatMap((name) => {
    const found = name.endsWith(".json") ? parse(join(registryHome(), name)) : undefined;
    return found && isAlive(found.pid) ? [found] : [];
  });
}

export function liveEntries(): RegistryEntry[] {
  const held = Moves.holds();
  const byId = new Map<string, RegistryEntry>();
  for (const found of runningEntries()) {
    const entry = { ...found, id: held.get(found.pid) ?? found.id };
    const seen = byId.get(entry.id);
    byId.set(entry.id, seen ? newest(seen, entry) : entry);
  }
  return [...byId.values()];
}

// The newest live process under the key wins: a resumed session leaves its old pid's entry behind.
const newestOf = (key: string): RegistryEntry | undefined =>
  liveEntries()
    .filter((one) => keyOf(one.id) === key)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))[0];

// A key a clear moved away answers from where it went, so a saved key or a handover never loses the agent.
export function entryOf(key: string): RegistryEntry | undefined {
  const own = newestOf(key);
  if (own) return own;
  const moved = Moves.latest(key);
  return moved === key ? undefined : newestOf(moved);
}

// Read past any hold, since this is how a move learns that the process has switched.
export function sessionIdOf(pid: number): string | undefined {
  return parse(join(registryHome(), `${pid}.json`))?.id;
}

export function keyFileOf(pid: number): string | undefined {
  let names: string[];
  try {
    names = readdirSync(registryHome());
  } catch {
    return undefined;
  }
  const name = names.find((one) => {
    const [left, hash, key, extra] = one.split(".");
    return left === String(pid) && !!hash && !!key && !extra;
  });
  if (!name) return undefined;
  return join(registryHome(), name);
}
